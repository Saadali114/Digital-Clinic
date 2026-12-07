import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { createNotification } from '../notifications/notifications.service.js';
import type { UpdateConsultationNotesInput } from './consultations.validation.js';

const CONSULTATION_APPOINTMENT_INCLUDE = {
  patientProfile: {
    select: {
      id: true,
      userId: true,
      bloodGroup: true,
      allergies: true,
      user: { select: { id: true, name: true } },
    },
  },
  doctorProfile: {
    select: {
      id: true,
      userId: true,
      specialization: true,
      user: { select: { id: true, name: true } },
    },
  },
  consultationSession: {
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
      },
    },
  },
} satisfies Prisma.AppointmentInclude;

type AppointmentWithConsultation = Prisma.AppointmentGetPayload<{
  include: typeof CONSULTATION_APPOINTMENT_INCLUDE;
}>;

export interface ConsultationViewerContext {
  appointment: AppointmentWithConsultation;
  viewerRole: 'PATIENT' | 'DOCTOR';
}

export async function getAuthorizedConsultationAppointment(
  appointmentId: string,
  actorUserId: string
): Promise<ConsultationViewerContext> {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: CONSULTATION_APPOINTMENT_INCLUDE,
  });

  if (!appointment) {
    throw new AppError('Appointment not found.', 404);
  }

  const isPatient = appointment.patientProfile.userId === actorUserId;
  const isDoctor = appointment.doctorProfile.userId === actorUserId;

  if (!isPatient && !isDoctor) {
    throw new AppError(
      'Access denied: You are not a participant in this consultation.',
      403
    );
  }

  if (appointment.consultationType !== 'VIDEO') {
    throw new AppError(
      'Online video consultation rooms are only available for VIDEO appointments.',
      400
    );
  }

  if (
    appointment.status !== 'CONFIRMED' &&
    appointment.status !== 'IN_PROGRESS' &&
    appointment.status !== 'COMPLETED'
  ) {
    throw new AppError(
      `Consultation room is unavailable while appointment status is '${appointment.status}'.`,
      409
    );
  }

  return {
    appointment,
    viewerRole: isDoctor ? 'DOCTOR' : 'PATIENT',
  };
}

function serializeConsultationResponse(
  appointment: AppointmentWithConsultation,
  session: NonNullable<AppointmentWithConsultation['consultationSession']>,
  viewerRole: 'PATIENT' | 'DOCTOR'
) {
  return {
    id: session.id,
    appointmentId: appointment.id,
    roomId: session.roomId,
    status: session.status,
    patientJoinedAt: session.patientJoinedAt?.toISOString() ?? null,
    doctorJoinedAt: session.doctorJoinedAt?.toISOString() ?? null,
    startedAt: session.startedAt?.toISOString() ?? null,
    endedAt: session.endedAt?.toISOString() ?? null,
    chiefComplaint: session.chiefComplaint,
    // Private doctor clinical notes are hidden from patient view unless explicitly summarized
    doctorNotes: viewerRole === 'DOCTOR' ? session.doctorNotes : undefined,
    diagnosisSummary: session.diagnosisSummary,
    recommendations: session.recommendations,
    followUpDate: session.followUpDate?.toISOString() ?? null,
    viewerRole,
    appointment: {
      id: appointment.id,
      startTime: appointment.startTime.toISOString(),
      endTime: appointment.endTime.toISOString(),
      status: appointment.status,
      reason: appointment.reason,
      patient: {
        userId: appointment.patientProfile.user.id,
        name: appointment.patientProfile.user.name,
        bloodGroup: appointment.patientProfile.bloodGroup,
        allergies: appointment.patientProfile.allergies,
      },
      doctor: {
        profileId: appointment.doctorProfile.id,
        userId: appointment.doctorProfile.user.id,
        name: appointment.doctorProfile.user.name,
        specialization: appointment.doctorProfile.specialization,
      },
    },
    messages: session.messages.map((m) => ({
      id: m.id,
      consultationSessionId: m.consultationSessionId,
      senderUserId: m.senderUserId,
      senderName: m.senderName,
      senderRole: m.senderRole,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function getOrCreateConsultationSession(
  appointmentId: string,
  actorUserId: string
) {
  const { appointment, viewerRole } = await getAuthorizedConsultationAppointment(
    appointmentId,
    actorUserId
  );

  const now = new Date();
  let session = appointment.consultationSession;

  if (!session) {
    session = await prisma.consultationSession.create({
      data: {
        appointmentId: appointment.id,
        roomId: `mc-${crypto.randomUUID()}`,
        status: appointment.status === 'COMPLETED' ? 'COMPLETED' : 'WAITING',
        chiefComplaint: appointment.reason ?? null,
        patientJoinedAt: viewerRole === 'PATIENT' ? now : null,
        doctorJoinedAt: viewerRole === 'DOCTOR' ? now : null,
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
  } else if (
    (viewerRole === 'PATIENT' && !session.patientJoinedAt) ||
    (viewerRole === 'DOCTOR' && !session.doctorJoinedAt)
  ) {
    session = await prisma.consultationSession.update({
      where: { id: session.id },
      data: {
        ...(viewerRole === 'PATIENT' && !session.patientJoinedAt
          ? { patientJoinedAt: now }
          : {}),
        ...(viewerRole === 'DOCTOR' && !session.doctorJoinedAt
          ? { doctorJoinedAt: now }
          : {}),
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  return serializeConsultationResponse(appointment, session, viewerRole);
}

export async function startConsultationSession(
  appointmentId: string,
  doctorUserId: string
) {
  const { appointment, viewerRole } = await getAuthorizedConsultationAppointment(
    appointmentId,
    doctorUserId
  );

  if (viewerRole !== 'DOCTOR') {
    throw new AppError('Only the assigned doctor can start the consultation.', 403);
  }

  if (
    appointment.status === 'COMPLETED' ||
    appointment.consultationSession?.status === 'COMPLETED'
  ) {
    throw new AppError('This consultation has already been completed.', 409);
  }

  const now = new Date();

  const updatedSession = await prisma.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id: appointment.id },
      data: { status: 'IN_PROGRESS' },
    });

    if (!appointment.consultationSession) {
      return tx.consultationSession.create({
        data: {
          appointmentId: appointment.id,
          roomId: `mc-${crypto.randomUUID()}`,
          status: 'IN_PROGRESS',
          startedAt: now,
          doctorJoinedAt: now,
          chiefComplaint: appointment.reason ?? null,
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    }

    return tx.consultationSession.update({
      where: { id: appointment.consultationSession.id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: appointment.consultationSession.startedAt ?? now,
        doctorJoinedAt: appointment.consultationSession.doctorJoinedAt ?? now,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  });

  const refreshedAppt = {
    ...appointment,
    status: 'IN_PROGRESS' as const,
  };

  return serializeConsultationResponse(refreshedAppt, updatedSession, 'DOCTOR');
}

function buildNotesPayload(input: UpdateConsultationNotesInput) {
  const data: Prisma.ConsultationSessionUpdateInput = {};
  if (input.chiefComplaint !== undefined) data.chiefComplaint = input.chiefComplaint;
  if (input.doctorNotes !== undefined) data.doctorNotes = input.doctorNotes;
  if (input.diagnosisSummary !== undefined) data.diagnosisSummary = input.diagnosisSummary;
  if (input.recommendations !== undefined) data.recommendations = input.recommendations;
  if (input.followUpDate !== undefined) {
    data.followUpDate = input.followUpDate ? new Date(input.followUpDate) : null;
  }
  return data;
}

export async function saveConsultationNotes(
  appointmentId: string,
  doctorUserId: string,
  input: UpdateConsultationNotesInput
) {
  const { appointment, viewerRole } = await getAuthorizedConsultationAppointment(
    appointmentId,
    doctorUserId
  );

  if (viewerRole !== 'DOCTOR') {
    throw new AppError('Only the assigned doctor can record clinical notes.', 403);
  }

  const notesData = buildNotesPayload(input);

  const session = appointment.consultationSession
    ? await prisma.consultationSession.update({
        where: { id: appointment.consultationSession.id },
        data: notesData,
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      })
    : await prisma.consultationSession.create({
        data: {
          appointmentId: appointment.id,
          roomId: `mc-${crypto.randomUUID()}`,
          status: appointment.status === 'COMPLETED' ? 'COMPLETED' : 'WAITING',
          chiefComplaint: input.chiefComplaint ?? appointment.reason ?? null,
          doctorNotes: input.doctorNotes ?? null,
          diagnosisSummary: input.diagnosisSummary ?? null,
          recommendations: input.recommendations ?? null,
          followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
        },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

  return serializeConsultationResponse(appointment, session, 'DOCTOR');
}

export async function endConsultationSession(
  appointmentId: string,
  doctorUserId: string,
  input: UpdateConsultationNotesInput
) {
  const { appointment, viewerRole } = await getAuthorizedConsultationAppointment(
    appointmentId,
    doctorUserId
  );

  if (viewerRole !== 'DOCTOR') {
    throw new AppError('Only the assigned doctor can end and complete the consultation.', 403);
  }

  const now = new Date();
  const notesData = buildNotesPayload(input);

  const completedSession = await prisma.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id: appointment.id },
      data: { status: 'COMPLETED' },
    });

    const session = appointment.consultationSession
      ? await tx.consultationSession.update({
          where: { id: appointment.consultationSession.id },
          data: {
            ...notesData,
            status: 'COMPLETED',
            startedAt: appointment.consultationSession.startedAt ?? now,
            endedAt: appointment.consultationSession.endedAt ?? now,
          },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        })
      : await tx.consultationSession.create({
          data: {
            appointmentId: appointment.id,
            roomId: `mc-${crypto.randomUUID()}`,
            status: 'COMPLETED',
            startedAt: now,
            endedAt: now,
            chiefComplaint: input.chiefComplaint ?? appointment.reason ?? null,
            doctorNotes: input.doctorNotes ?? null,
            diagnosisSummary: input.diagnosisSummary ?? null,
            recommendations: input.recommendations ?? null,
            followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
          },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        });

    await createNotification(tx, {
      userId: appointment.patientProfile.userId,
      appointmentId: appointment.id,
      type: 'SYSTEM',
      title: 'Consultation Summary Available',
      message: `Your consultation with Dr. ${appointment.doctorProfile.user.name} is complete. View your summary in your Patient Portal medical record history.`,
    });

    return session;
  });

  const refreshedAppt = {
    ...appointment,
    status: 'COMPLETED' as const,
  };

  return serializeConsultationResponse(refreshedAppt, completedSession, 'DOCTOR');
}

export async function postConsultationMessage(
  appointmentId: string,
  actorUserId: string,
  content: string
) {
  const { appointment, viewerRole } = await getAuthorizedConsultationAppointment(
    appointmentId,
    actorUserId
  );

  if (
    appointment.status === 'COMPLETED' ||
    appointment.consultationSession?.status === 'COMPLETED'
  ) {
    throw new AppError('Cannot send messages after a consultation has completed.', 409);
  }

  const session =
    appointment.consultationSession ??
    (await prisma.consultationSession.create({
      data: {
        appointmentId: appointment.id,
        roomId: `mc-${crypto.randomUUID()}`,
        status: 'WAITING',
        chiefComplaint: appointment.reason ?? null,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    }));

  const senderName =
    viewerRole === 'DOCTOR'
      ? `Dr. ${appointment.doctorProfile.user.name}`
      : appointment.patientProfile.user.name;

  const message = await prisma.consultationMessage.create({
    data: {
      consultationSessionId: session.id,
      senderUserId: actorUserId,
      senderName,
      senderRole: viewerRole,
      content,
    },
  });

  return {
    id: message.id,
    consultationSessionId: message.consultationSessionId,
    senderUserId: message.senderUserId,
    senderName: message.senderName,
    senderRole: message.senderRole,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  };
}

export async function listPatientConsultationHistory(patientUserId: string) {
  const sessions = await prisma.consultationSession.findMany({
    where: {
      status: 'COMPLETED',
      appointment: {
        patientProfile: { userId: patientUserId },
      },
    },
    orderBy: [{ endedAt: 'desc' }, { updatedAt: 'desc' }],
    include: {
      appointment: {
        include: {
          doctorProfile: {
            select: {
              id: true,
              specialization: true,
              user: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    appointmentId: s.appointmentId,
    roomId: s.roomId,
    consultationDate: (s.endedAt ?? s.startedAt ?? s.appointment.startTime).toISOString(),
    doctorName: s.appointment.doctorProfile.user.name,
    doctorProfileId: s.appointment.doctorProfile.id,
    specialization: s.appointment.doctorProfile.specialization,
    chiefComplaint: s.chiefComplaint,
    diagnosisSummary: s.diagnosisSummary,
    recommendations: s.recommendations,
    followUpDate: s.followUpDate?.toISOString() ?? null,
  }));
}
