import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';
import {
  createAppointmentSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../src/modules/appointments/appointments.validation.js';
import {
  createAppointmentWithLock,
  rescheduleAppointmentWithLock,
  updateAppointmentStatus,
  validateStatusTransition,
} from '../src/modules/appointments/appointments.service.js';
import { processUpcomingAppointmentReminders } from '../src/modules/notifications/notifications.service.js';

describe('Appointment Validation & Lifecycle State Machine', () => {
  it('validates createAppointmentSchema payloads', () => {
    const valid = createAppointmentSchema.safeParse({
      doctorProfileId: '550e8400-e29b-41d4-a716-446655440000',
      startTime: '2027-01-10T10:00:00.000Z',
      consultationType: 'VIDEO',
      reason: 'Follow-up cardiology consultation',
    });
    expect(valid.success).toBe(true);

    const badReason = createAppointmentSchema.safeParse({
      doctorProfileId: '550e8400-e29b-41d4-a716-446655440000',
      startTime: '2027-01-10T10:00:00.000Z',
      consultationType: 'VIDEO',
      reason: 'hi',
    });
    expect(badReason.success).toBe(false);
  });

  it('validates status and reschedule schemas', () => {
    expect(updateAppointmentStatusSchema.safeParse({ status: 'CONFIRMED' }).success).toBe(true);
    expect(updateAppointmentStatusSchema.safeParse({ status: 'REQUESTED' }).success).toBe(false);
    expect(
      rescheduleAppointmentSchema.safeParse({ startTime: '2027-01-10T11:00:00.000Z' }).success
    ).toBe(true);
  });

  it('enforces appointment state transitions and role permissions', () => {
    expect(validateStatusTransition('REQUESTED', 'CONFIRMED', 'DOCTOR')).toEqual({ allowed: true });
    expect(validateStatusTransition('REQUESTED', 'CONFIRMED', 'PATIENT').allowed).toBe(false);
    expect(validateStatusTransition('REQUESTED', 'CANCELLED', 'PATIENT')).toEqual({ allowed: true });
    expect(validateStatusTransition('CONFIRMED', 'COMPLETED', 'DOCTOR')).toEqual({ allowed: true });
    expect(validateStatusTransition('CONFIRMED', 'COMPLETED', 'PATIENT').allowed).toBe(false);
    expect(validateStatusTransition('CANCELLED', 'CONFIRMED', 'DOCTOR').allowed).toBe(false);
    expect(validateStatusTransition('COMPLETED', 'CANCELLED', 'DOCTOR').allowed).toBe(false);
  });
});

describe('Appointment Concurrency Lock & Notification Integration', () => {
  const testRunId = Date.now().toString();
  let doctorUserId = '';
  let doctorProfileId = '';
  const patientUserIds: string[] = [];

  // Pick a future date 10 days from now
  const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const futureDayOfWeek = futureDate.getUTCDay();
  const futureDateStr = futureDate.toISOString().slice(0, 10);
  const slotOneIso = `${futureDateStr}T10:00:00.000Z`;
  const slotTwoIso = `${futureDateStr}T10:30:00.000Z`;

  beforeAll(async () => {
    const pwHash = await hashPassword('TestPass123!');

    const doctorUser = await prisma.user.create({
      data: {
        name: `Dr. Concurrency Test ${testRunId}`,
        email: `doc-test-${testRunId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'DOCTOR',
        status: 'ACTIVE',
        doctorProfile: {
          create: {
            specialization: 'Cardiology',
            verificationStatus: 'VERIFIED',
            consultationFee: 100,
            yearsOfExperience: 8,
            availabilityRules: {
              create: {
                dayOfWeek: futureDayOfWeek,
                startTime: '09:00',
                endTime: '12:00',
                slotDurationMinutes: 30,
                isActive: true,
              },
            },
          },
        },
      },
      include: { doctorProfile: true },
    });

    doctorUserId = doctorUser.id;
    doctorProfileId = doctorUser.doctorProfile!.id;

    for (let i = 0; i < 4; i++) {
      const patient = await prisma.user.create({
        data: {
          name: `Patient Test ${i} ${testRunId}`,
          email: `patient-${i}-${testRunId}@mediconnect.local`,
          passwordHash: pwHash,
          role: 'PATIENT',
          status: 'ACTIVE',
          patientProfile: { create: {} },
        },
      });
      patientUserIds.push(patient.id);
    }
  });

  afterAll(async () => {
    const allUserIds = [doctorUserId, ...patientUserIds].filter(Boolean);
    if (allUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: allUserIds } },
      });
    }
  });

  it('prevents double-booking when 4 patients concurrently reserve the exact same slot', async () => {
    const attempts = patientUserIds.map((pUserId) =>
      createAppointmentWithLock(pUserId, {
        doctorProfileId,
        startTime: slotOneIso,
        consultationType: 'VIDEO',
        reason: 'Concurrent booking integrity test',
      })
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(3);

    const winningAppt = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof createAppointmentWithLock>>>).value;
    expect(winningAppt.status).toBe('REQUESTED');

    // Notifications should have been generated for doctor and winning patient
    const doctorNotifs = await prisma.notification.findMany({
      where: { userId: doctorUserId, appointmentId: winningAppt.id },
    });
    expect(doctorNotifs.length).toBeGreaterThanOrEqual(1);

    // Doctor confirms appointment
    const confirmed = await updateAppointmentStatus({
      appointmentId: winningAppt.id,
      actorUserId: doctorUserId,
      actorRole: 'DOCTOR',
      targetStatus: 'CONFIRMED',
    });
    expect(confirmed.status).toBe('CONFIRMED');

    // Reminder trigger fires once when referenceNow is 10 minutes prior to startTime
    const tenMinBefore = new Date(new Date(slotOneIso).getTime() - 10 * 60_000);
    const sentFirst = await processUpcomingAppointmentReminders(15, tenMinBefore);
    expect(sentFirst).toBeGreaterThanOrEqual(1);

    // Running reminder trigger a second time must NOT duplicate reminders
    const reminderNotifsBefore = await prisma.notification.count({
      where: { appointmentId: winningAppt.id, type: 'APPOINTMENT_REMINDER' },
    });
    expect(reminderNotifsBefore).toBe(2); // 1 for patient + 1 for doctor

    await processUpcomingAppointmentReminders(15, tenMinBefore);
    const reminderNotifsAfter = await prisma.notification.count({
      where: { appointmentId: winningAppt.id, type: 'APPOINTMENT_REMINDER' },
    });
    expect(reminderNotifsAfter).toBe(2);

    // Reschedule to slotTwoIso
    const rescheduled = await rescheduleAppointmentWithLock({
      appointmentId: winningAppt.id,
      actorUserId: winningAppt.patient.userId,
      newStartTimeIso: slotTwoIso,
    });
    expect(rescheduled.startTime).toBe(slotTwoIso);
    expect(rescheduled.status).toBe('REQUESTED');

    // Now slotOneIso is free again and can be booked by another patient
    const rebooked = await createAppointmentWithLock(patientUserIds[1], {
      doctorProfileId,
      startTime: slotOneIso,
      consultationType: 'IN_PERSON',
      reason: 'Booking slot freed by reschedule',
    });
    expect(rebooked.startTime).toBe(slotOneIso);
  });
});
