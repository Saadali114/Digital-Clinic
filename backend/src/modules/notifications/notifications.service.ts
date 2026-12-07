import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';

export interface CreateNotificationInput {
  userId: string;
  appointmentId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  emailSent?: boolean;
}

/**
 * Formats an ISO or Date timestamp into a concise human-readable UTC label for notifications.
 */
export function formatAppointmentTimeLabel(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: true,
  }) + ' UTC';
}

/**
 * Dispatches an email notification when SMTP configuration is present, or logs in development.
 * Never throws so appointment workflows remain resilient if email transport is offline.
 */
export async function dispatchNotificationEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<boolean> {
  const emailHost = process.env.EMAIL_SERVER_HOST;
  if (!emailHost) {
    if (env.NODE_ENV === 'development') {
      console.info(`[Notification Email Stub] To: ${params.to} | Subject: ${params.subject}`);
    }
    return false;
  }

  // Hook point for production SMTP relay integration
  console.info(`[Notification Email Queued via ${emailHost}] To: ${params.to} | Subject: ${params.subject}`);
  return true;
}

export async function createNotification(
  client: Prisma.TransactionClient | typeof prisma,
  input: CreateNotificationInput
) {
  return client.notification.create({
    data: {
      userId: input.userId,
      appointmentId: input.appointmentId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      emailSent: input.emailSent ?? false,
    },
  });
}

export async function notifyAppointmentParticipants(
  tx: Prisma.TransactionClient,
  params: {
    appointmentId: string;
    patientUserId: string;
    patientName: string;
    doctorUserId: string;
    doctorName: string;
    startTime: Date;
    event: 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'RESCHEDULED';
    actorRole?: 'PATIENT' | 'DOCTOR' | 'ADMIN' | 'SUPER_ADMIN';
    cancelReason?: string | null;
  }
): Promise<void> {
  const timeLabel = formatAppointmentTimeLabel(params.startTime);

  switch (params.event) {
    case 'REQUESTED': {
      await createNotification(tx, {
        userId: params.doctorUserId,
        appointmentId: params.appointmentId,
        type: 'APPOINTMENT_REQUESTED',
        title: 'New Appointment Request',
        message: `${params.patientName} requested a consultation for ${timeLabel}.`,
      });
      await createNotification(tx, {
        userId: params.patientUserId,
        appointmentId: params.appointmentId,
        type: 'APPOINTMENT_REQUESTED',
        title: 'Appointment Request Submitted',
        message: `Your consultation request with Dr. ${params.doctorName} for ${timeLabel} is awaiting confirmation.`,
      });
      break;
    }

    case 'CONFIRMED': {
      await createNotification(tx, {
        userId: params.patientUserId,
        appointmentId: params.appointmentId,
        type: 'APPOINTMENT_CONFIRMED',
        title: 'Appointment Confirmed',
        message: `Dr. ${params.doctorName} confirmed your consultation scheduled for ${timeLabel}.`,
      });
      break;
    }

    case 'CANCELLED': {
      const reasonSuffix = params.cancelReason ? ` Reason: ${params.cancelReason}` : '';
      if (params.actorRole === 'PATIENT') {
        await createNotification(tx, {
          userId: params.doctorUserId,
          appointmentId: params.appointmentId,
          type: 'APPOINTMENT_CANCELLED',
          title: 'Appointment Cancelled by Patient',
          message: `${params.patientName} cancelled the consultation scheduled for ${timeLabel}.${reasonSuffix}`,
        });
      } else {
        await createNotification(tx, {
          userId: params.patientUserId,
          appointmentId: params.appointmentId,
          type: 'APPOINTMENT_CANCELLED',
          title: 'Appointment Cancelled',
          message: `Your consultation with Dr. ${params.doctorName} for ${timeLabel} was cancelled.${reasonSuffix}`,
        });
      }
      break;
    }

    case 'RESCHEDULED': {
      await createNotification(tx, {
        userId: params.doctorUserId,
        appointmentId: params.appointmentId,
        type: 'APPOINTMENT_RESCHEDULED',
        title: 'Appointment Rescheduled',
        message: `Consultation with ${params.patientName} has been rescheduled to ${timeLabel}.`,
      });
      await createNotification(tx, {
        userId: params.patientUserId,
        appointmentId: params.appointmentId,
        type: 'APPOINTMENT_RESCHEDULED',
        title: 'Appointment Rescheduled',
        message: `Your consultation with Dr. ${params.doctorName} has been moved to ${timeLabel}.`,
      });
      break;
    }
  }
}

/**
 * Scans for confirmed appointments starting within the next `windowMinutes` (default 15)
 * that have not yet received a pre-call reminder, and creates reminder notifications
 * for both the patient and doctor atomically.
 */
export async function processUpcomingAppointmentReminders(
  windowMinutes = 15,
  referenceNow?: Date
): Promise<number> {
  const now = referenceNow ?? new Date();
  const windowEnd = new Date(now.getTime() + windowMinutes * 60_000);

  const upcoming = await prisma.appointment.findMany({
    where: {
      status: 'CONFIRMED',
      reminderSentAt: null,
      startTime: {
        gte: now,
        lte: windowEnd,
      },
    },
    include: {
      patientProfile: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      doctorProfile: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  let sentCount = 0;

  for (const appt of upcoming) {
    const claimed = await prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.updateMany({
        where: {
          id: appt.id,
          reminderSentAt: null,
          status: 'CONFIRMED',
        },
        data: {
          reminderSentAt: now,
        },
      });

      if (updated.count === 0) {
        return false;
      }

      const timeLabel = formatAppointmentTimeLabel(appt.startTime);

      await createNotification(tx, {
        userId: appt.patientProfile.user.id,
        appointmentId: appt.id,
        type: 'APPOINTMENT_REMINDER',
        title: 'Upcoming Consultation Reminder',
        message: `Reminder: Your consultation with Dr. ${appt.doctorProfile.user.name} starts soon (${timeLabel}).`,
      });

      await createNotification(tx, {
        userId: appt.doctorProfile.user.id,
        appointmentId: appt.id,
        type: 'APPOINTMENT_REMINDER',
        title: 'Upcoming Consultation Reminder',
        message: `Reminder: Consultation with ${appt.patientProfile.user.name} starts soon (${timeLabel}).`,
      });

      return true;
    });

    if (claimed) {
      sentCount += 1;
      await Promise.all([
        dispatchNotificationEmail({
          to: appt.patientProfile.user.email,
          subject: 'MediConnect: Consultation Starting Soon',
          body: `Your consultation with Dr. ${appt.doctorProfile.user.name} starts at ${formatAppointmentTimeLabel(appt.startTime)}.`,
        }),
        dispatchNotificationEmail({
          to: appt.doctorProfile.user.email,
          subject: 'MediConnect: Consultation Starting Soon',
          body: `Your consultation with ${appt.patientProfile.user.name} starts at ${formatAppointmentTimeLabel(appt.startTime)}.`,
        }),
      ]);
    }
  }

  return sentCount;
}
