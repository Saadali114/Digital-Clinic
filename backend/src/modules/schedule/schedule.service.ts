import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { timeToMinutes } from './schedule.validation.js';

export interface RuleLike {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  isActive: boolean;
}

export interface OverrideLike {
  date: Date;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
}

export interface BookedInterval {
  startTime: Date;
  endTime: Date;
}

export interface GeneratedSlot {
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  available: boolean;
}

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseUtcDateMidnight(yyyyMmDd: string): Date {
  return new Date(`${yyyyMmDd}T00:00:00.000Z`);
}

/**
 * Generates concrete appointment slots for a UTC date range using recurring weekly rules,
 * date-specific overrides, and active booked intervals.
 */
export function generateTimeSlotsForRange(params: {
  fromDate: Date;
  days: number;
  rules: RuleLike[];
  overrides: OverrideLike[];
  bookedIntervals: BookedInterval[];
  now?: Date;
}): GeneratedSlot[] {
  const { fromDate, days, rules, overrides, bookedIntervals } = params;
  const now = params.now ?? new Date();
  const slots: GeneratedSlot[] = [];

  const overrideMap = new Map<string, OverrideLike>();
  for (const ov of overrides) {
    overrideMap.set(formatUtcDate(ov.date), ov);
  }

  const defaultDuration =
    rules.find((r) => r.isActive)?.slotDurationMinutes ?? 30;

  for (let offset = 0; offset < days; offset++) {
    const dayStart = new Date(
      Date.UTC(
        fromDate.getUTCFullYear(),
        fromDate.getUTCMonth(),
        fromDate.getUTCDate() + offset,
        0,
        0,
        0,
        0
      )
    );
    const dateKey = formatUtcDate(dayStart);
    const dayOfWeek = dayStart.getUTCDay();
    const override = overrideMap.get(dateKey);

    let windows: Array<{ startMin: number; endMin: number; duration: number }> = [];

    if (override) {
      if (!override.isAvailable) {
        continue;
      }
      if (override.startTime && override.endTime) {
        windows = [
          {
            startMin: timeToMinutes(override.startTime),
            endMin: timeToMinutes(override.endTime),
            duration: defaultDuration,
          },
        ];
      }
    } else {
      windows = rules
        .filter((r) => r.isActive && r.dayOfWeek === dayOfWeek)
        .map((r) => ({
          startMin: timeToMinutes(r.startTime),
          endMin: timeToMinutes(r.endTime),
          duration: r.slotDurationMinutes,
        }))
        .sort((a, b) => a.startMin - b.startMin);
    }

    for (const win of windows) {
      for (
        let cursor = win.startMin;
        cursor + win.duration <= win.endMin;
        cursor += win.duration
      ) {
        const slotStart = new Date(dayStart.getTime() + cursor * 60_000);
        const slotEnd = new Date(slotStart.getTime() + win.duration * 60_000);

        if (slotStart.getTime() <= now.getTime()) {
          continue;
        }

        const isTaken = bookedIntervals.some(
          (booked) =>
            booked.startTime.getTime() < slotEnd.getTime() &&
            booked.endTime.getTime() > slotStart.getTime()
        );

        slots.push({
          date: dateKey,
          startTime: slotStart.toISOString(),
          endTime: slotEnd.toISOString(),
          durationMinutes: win.duration,
          available: !isTaken,
        });
      }
    }
  }

  return slots;
}

/**
 * Fetches availability slots for a verified active doctor across a date window.
 */
export async function getDoctorSlots(
  doctorProfileId: string,
  fromStr?: string,
  days = 7
): Promise<{ slots: GeneratedSlot[]; timezone: 'UTC' } | null> {
  const doctor = await prisma.doctorProfile.findFirst({
    where: {
      OR: [{ id: doctorProfileId }, { userId: doctorProfileId }],
      verificationStatus: 'VERIFIED',
      user: {
        status: 'ACTIVE',
        role: 'DOCTOR',
      },
    },
    select: { id: true },
  });

  if (!doctor) {
    return null;
  }

  const now = new Date();
  const fromDate = fromStr
    ? parseUtcDateMidnight(fromStr)
    : parseUtcDateMidnight(formatUtcDate(now));
  const rangeEnd = new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000);

  const [rules, overrides, activeAppointments] = await Promise.all([
    prisma.availabilityRule.findMany({
      where: { doctorProfileId: doctor.id, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    }),
    prisma.availabilityOverride.findMany({
      where: {
        doctorProfileId: doctor.id,
        date: { gte: fromDate, lt: rangeEnd },
      },
    }),
    prisma.appointment.findMany({
      where: {
        doctorProfileId: doctor.id,
        status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] },
        startTime: { lt: rangeEnd },
        endTime: { gt: fromDate },
      },
      select: { startTime: true, endTime: true },
    }),
  ]);

  const slots = generateTimeSlotsForRange({
    fromDate,
    days,
    rules,
    overrides,
    bookedIntervals: activeAppointments,
    now,
  });

  return { slots, timezone: 'UTC' };
}

/**
 * Validates inside a transaction that the exact requested startTime matches
 * an open slot on the doctor's schedule and returns the expected slot endTime.
 */
export async function resolveValidSlotForBooking(
  tx: Prisma.TransactionClient,
  doctorProfileId: string,
  requestedStart: Date
): Promise<{ valid: true; endTime: Date } | { valid: false; reason: string }> {
  const now = new Date();
  if (requestedStart.getTime() <= now.getTime()) {
    return { valid: false, reason: 'Appointment start time must be in the future.' };
  }

  const dateStr = formatUtcDate(requestedStart);
  const dayMidnight = parseUtcDateMidnight(dateStr);

  const [rules, override] = await Promise.all([
    tx.availabilityRule.findMany({
      where: {
        doctorProfileId,
        dayOfWeek: dayMidnight.getUTCDay(),
        isActive: true,
      },
    }),
    tx.availabilityOverride.findUnique({
      where: {
        doctorProfileId_date: {
          doctorProfileId,
          date: dayMidnight,
        },
      },
    }),
  ]);

  const generated = generateTimeSlotsForRange({
    fromDate: dayMidnight,
    days: 1,
    rules,
    overrides: override ? [override] : [],
    bookedIntervals: [],
    now,
  });

  const matchingSlot = generated.find(
    (s) => new Date(s.startTime).getTime() === requestedStart.getTime()
  );

  if (!matchingSlot) {
    return {
      valid: false,
      reason: 'The selected time does not match any open slot in the doctor availability schedule.',
    };
  }

  return { valid: true, endTime: new Date(matchingSlot.endTime) };
}
