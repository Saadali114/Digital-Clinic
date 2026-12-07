import { Prisma, type AppointmentStatus, type Role } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { resolveValidSlotForBooking } from '../schedule/schedule.service.js';
import {
  dispatchNotificationEmail,
  formatAppointmentTimeLabel,
  notifyAppointmentParticipants,
} from '../notifications/notifications.service.js';
import type { CreateAppointmentInput } from './appointments.validation.js';

export type TargetAppointmentStatus = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

/**
 * Validates appointment lifecycle transitions and role permissions.
 */
export function validateStatusTransition(
  currentStatus: AppointmentStatus,
  targetStatus: TargetAppointmentStatus,
  actorRole: Role
): { allowed: true } | { allowed: false; statusCode: number; message: string } {
  if (currentStatus === targetStatus) {
    return {
      allowed: false,
      statusCode: 400,
      message: `Appointment is already in '${currentStatus}' status.`,
    };
  }

  if (currentStatus === 'CANCELLED' || currentStatus === 'COMPLETED' || currentStatus === 'NO_SHOW') {
    return {
      allowed: false,
      statusCode: 409,
      message: `Cannot transition a '${currentStatus}' appointment to '${targetStatus}'.`,
    };
  }

  if (targetStatus === 'CONFIRMED') {
    if (actorRole !== 'DOCTOR') {
      return {
        allowed: false,
        statusCode: 403,
        message: 'Only the assigned doctor can confirm an appointment request.',
      };
    }
    if (currentStatus !== 'REQUESTED') {
      return {
        allowed: false,
        statusCode: 409,
        message: `Only REQUESTED appointments can be confirmed (current: ${currentStatus}).`,
      };
    }
    return { allowed: true };
  }

  if (targetStatus === 'CANCELLED') {
    if (actorRole !== 'PATIENT' && actorRole !== 'DOCTOR') {
      return {
        allowed: false,
        statusCode: 403,
        message: 'Only the patient or doctor can cancel this appointment.',
      };
    }
    if (currentStatus !== 'REQUESTED' && currentStatus !== 'CONFIRMED') {
      return {
        allowed: false,
        statusCode: 409,
        message: `Only REQUESTED or CONFIRMED appointments can be cancelled (current: ${currentStatus}).`,
      };
    }
    return { allowed: true };
  }

  if (targetStatus === 'COMPLETED' || targetStatus === 'NO_SHOW') {
    if (actorRole !== 'DOCTOR') {
      return {
        allowed: false,
        statusCode: 403,
        message: `Only the assigned doctor can mark an appointment as ${targetStatus}.`,
      };
    }
    if (currentStatus !== 'CONFIRMED' && currentStatus !== 'IN_PROGRESS') {
      return {
        allowed: false,
        statusCode: 409,
        message: `Only CONFIRMED or IN_PROGRESS appointments can be marked ${targetStatus}.`,
      };
    }
    return { allowed: true };
  }

  return {
    allowed: false,
    statusCode: 400,
    message: 'Unsupported appointment status transition.',
  };
}

function isUniqueViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return true;
  }
  if (error instanceof Error && error.message.includes('Appointment_active_slot_unique_idx')) {
    return true;
  }
  return false;
}

const APPOINTMENT_INCLUDE = {
  patientProfile: {
    select: {
      id: true,
      userId: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
  doctorProfile: {
    select: {
      id: true,
      userId: true,
      specialization: true,
      consultationFee: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
} satisfies Prisma.AppointmentInclude;

export function serializeAppointment(
  appt: Prisma.AppointmentGetPayload<{ include: typeof APPOINTMENT_INCLUDE }>
) {
  return {
    id: appt.id,
    patientProfileId: appt.patientProfileId,
    doctorProfileId: appt.doctorProfileId,
    startTime: appt.startTime.toISOString(),
    endTime: appt.endTime.toISOString(),
    consultationType: appt.consultationType,
    status: appt.status,
    reason: appt.reason,
    cancelReason: appt.cancelReason,
    cancelledByUserId: appt.cancelledByUserId,
    createdAt: appt.createdAt.toISOString(),
    updatedAt: appt.updatedAt.toISOString(),
    patient: {
      profileId: appt.patientProfile.id,
      userId: appt.patientProfile.user.id,
      name: appt.patientProfile.user.name,
    },
    doctor: {
      profileId: appt.doctorProfile.id,
      userId: appt.doctorProfile.user.id,
      name: appt.doctorProfile.user.name,
      specialization: appt.doctorProfile.specialization,
      consultationFee: Number(appt.doctorProfile.consultationFee),
    },
  };
}

/**
 * Creates an appointment using a pessimistic row lock (`FOR UPDATE`) on the target DoctorProfile
 * plus PostgreSQL partial unique index protection to prevent double-booking under concurrency.
 */
export async function createAppointmentWithLock(
  patientUserId: string,
  input: CreateAppointmentInput
) {
  const requestedStart = new Date(input.startTime);

  const patientProfile = await prisma.patientProfile.findUnique({
    where: { userId: patientUserId },
    include: {
      user: { select: { id: true, name: true, email: true, status: true } },
    },
  });

  if (!patientProfile) {
    throw new AppError('Patient profile not found for your account.', 404);
  }

  if (patientProfile.user.status !== 'ACTIVE') {
    throw new AppError('Only active patient accounts can book consultations.', 403);
  }

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      // Lock the doctor profile row to serialize concurrent reservations for this doctor
      const lockedDoctors = await tx.$queryRaw<
        Array<{
          id: string;
          userId: string;
          verificationStatus: string;
        }>
      >`SELECT id, "userId", "verificationStatus"::text AS "verificationStatus" FROM "DoctorProfile" WHERE id = ${input.doctorProfileId} FOR UPDATE`;

      const lockedDoctor = lockedDoctors[0];
      if (!lockedDoctor) {
        throw new AppError('Doctor profile not found.', 404);
      }

      if (lockedDoctor.userId === patientUserId) {
        throw new AppError('You cannot book an appointment with your own doctor profile.', 400);
      }

      const doctorUser = await tx.user.findUnique({
        where: { id: lockedDoctor.userId },
        select: { id: true, name: true, email: true, status: true, role: true },
      });

      if (
        !doctorUser ||
        doctorUser.status !== 'ACTIVE' ||
        doctorUser.role !== 'DOCTOR' ||
        lockedDoctor.verificationStatus !== 'VERIFIED'
      ) {
        throw new AppError('Doctor is currently not verified or available for bookings.', 404);
      }

      // Validate the requested startTime matches an active slot in the doctor's schedule
      const slotCheck = await resolveValidSlotForBooking(tx, lockedDoctor.id, requestedStart);
      if (!slotCheck.valid) {
        throw new AppError(slotCheck.reason, 400);
      }

      const endTime = slotCheck.endTime;

      // Check overlapping non-cancelled appointments for this doctor
      const doctorConflict = await tx.appointment.findFirst({
        where: {
          doctorProfileId: lockedDoctor.id,
          status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] },
          startTime: { lt: endTime },
          endTime: { gt: requestedStart },
        },
        select: { id: true },
      });

      if (doctorConflict) {
        throw new AppError(
          'This time slot is already reserved. Please select another available slot.',
          409
        );
      }

      // Check overlapping active appointments for this patient
      const patientConflict = await tx.appointment.findFirst({
        where: {
          patientProfileId: patientProfile.id,
          status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] },
          startTime: { lt: endTime },
          endTime: { gt: requestedStart },
        },
        select: { id: true },
      });

      if (patientConflict) {
        throw new AppError(
          'You already have an active appointment overlapping with this time slot.',
          409
        );
      }

      const appointment = await tx.appointment.create({
        data: {
          patientProfileId: patientProfile.id,
          doctorProfileId: lockedDoctor.id,
          startTime: requestedStart,
          endTime,
          consultationType: input.consultationType,
          status: 'REQUESTED',
          reason: input.reason,
        },
        include: APPOINTMENT_INCLUDE,
      });

      await notifyAppointmentParticipants(tx, {
        appointmentId: appointment.id,
        patientUserId: patientProfile.user.id,
        patientName: patientProfile.user.name,
        doctorUserId: doctorUser.id,
        doctorName: doctorUser.name,
        startTime: appointment.startTime,
        event: 'REQUESTED',
      });

      return appointment;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        'This time slot was just reserved by another patient. Please choose another slot.',
        409
      );
    }
    throw error;
  }

  const timeLabel = formatAppointmentTimeLabel(created.startTime);
  await Promise.all([
    dispatchNotificationEmail({
      to: created.doctorProfile.user.email,
      subject: 'MediConnect: New Consultation Request',
      body: `${created.patientProfile.user.name} requested a consultation on ${timeLabel}.`,
    }),
    dispatchNotificationEmail({
      to: created.patientProfile.user.email,
      subject: 'MediConnect: Appointment Request Received',
      body: `Your request with Dr. ${created.doctorProfile.user.name} for ${timeLabel} has been submitted.`,
    }),
  ]);

  return serializeAppointment(created);
}

export async function updateAppointmentStatus(params: {
  appointmentId: string;
  actorUserId: string;
  actorRole: Role;
  targetStatus: TargetAppointmentStatus;
  cancelReason?: string;
}) {
  const existing = await prisma.appointment.findUnique({
    where: { id: params.appointmentId },
    include: APPOINTMENT_INCLUDE,
  });

  if (!existing) {
    throw new AppError('Appointment not found.', 404);
  }

  const isPatientOwner = existing.patientProfile.userId === params.actorUserId;
  const isDoctorOwner = existing.doctorProfile.userId === params.actorUserId;

  if (!isPatientOwner && !isDoctorOwner) {
    throw new AppError('Access denied: You do not have permission to update this appointment.', 403);
  }

  const effectiveRole: Role = isDoctorOwner ? 'DOCTOR' : 'PATIENT';
  const check = validateStatusTransition(existing.status, params.targetStatus, effectiveRole);

  if (!check.allowed) {
    throw new AppError(check.message, check.statusCode);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: params.targetStatus,
        ...(params.targetStatus === 'CANCELLED'
          ? {
              cancelReason: params.cancelReason || null,
              cancelledByUserId: params.actorUserId,
            }
          : {}),
      },
      include: APPOINTMENT_INCLUDE,
    });

    if (params.targetStatus === 'CONFIRMED' || params.targetStatus === 'CANCELLED') {
      await notifyAppointmentParticipants(tx, {
        appointmentId: record.id,
        patientUserId: record.patientProfile.user.id,
        patientName: record.patientProfile.user.name,
        doctorUserId: record.doctorProfile.user.id,
        doctorName: record.doctorProfile.user.name,
        startTime: record.startTime,
        event: params.targetStatus,
        actorRole: effectiveRole,
        cancelReason: params.cancelReason,
      });
    }

    return record;
  });

  return serializeAppointment(updated);
}

export async function rescheduleAppointmentWithLock(params: {
  appointmentId: string;
  actorUserId: string;
  newStartTimeIso: string;
}) {
  const newStart = new Date(params.newStartTimeIso);

  const existing = await prisma.appointment.findUnique({
    where: { id: params.appointmentId },
    include: APPOINTMENT_INCLUDE,
  });

  if (!existing) {
    throw new AppError('Appointment not found.', 404);
  }

  const isPatientOwner = existing.patientProfile.userId === params.actorUserId;
  const isDoctorOwner = existing.doctorProfile.userId === params.actorUserId;

  if (!isPatientOwner && !isDoctorOwner) {
    throw new AppError('Access denied: You cannot reschedule this appointment.', 403);
  }

  if (existing.status !== 'REQUESTED' && existing.status !== 'CONFIRMED') {
    throw new AppError(
      `Only REQUESTED or CONFIRMED appointments can be rescheduled (current: ${existing.status}).`,
      409
    );
  }

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "DoctorProfile" WHERE id = ${existing.doctorProfileId} FOR UPDATE`;

      const slotCheck = await resolveValidSlotForBooking(tx, existing.doctorProfileId, newStart);
      if (!slotCheck.valid) {
        throw new AppError(slotCheck.reason, 400);
      }

      const newEnd = slotCheck.endTime;

      const doctorConflict = await tx.appointment.findFirst({
        where: {
          id: { not: existing.id },
          doctorProfileId: existing.doctorProfileId,
          status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] },
          startTime: { lt: newEnd },
          endTime: { gt: newStart },
        },
        select: { id: true },
      });

      if (doctorConflict) {
        throw new AppError(
          'The requested new time slot is already reserved.',
          409
        );
      }

      const patientConflict = await tx.appointment.findFirst({
        where: {
          id: { not: existing.id },
          patientProfileId: existing.patientProfileId,
          status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] },
          startTime: { lt: newEnd },
          endTime: { gt: newStart },
        },
        select: { id: true },
      });

      if (patientConflict) {
        throw new AppError(
          'Patient already has another active appointment during that time slot.',
          409
        );
      }

      const nextStatus: AppointmentStatus = isPatientOwner ? 'REQUESTED' : existing.status;

      const record = await tx.appointment.update({
        where: { id: existing.id },
        data: {
          startTime: newStart,
          endTime: newEnd,
          status: nextStatus,
          reminderSentAt: null,
        },
        include: APPOINTMENT_INCLUDE,
      });

      await notifyAppointmentParticipants(tx, {
        appointmentId: record.id,
        patientUserId: record.patientProfile.user.id,
        patientName: record.patientProfile.user.name,
        doctorUserId: record.doctorProfile.user.id,
        doctorName: record.doctorProfile.user.name,
        startTime: record.startTime,
        event: 'RESCHEDULED',
      });

      return record;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('The requested new time slot was just reserved.', 409);
    }
    throw error;
  }

  return serializeAppointment(updated);
}
