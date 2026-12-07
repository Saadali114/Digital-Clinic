import { describe, it, expect } from 'vitest';
import {
  availabilityRuleInputSchema,
  updateScheduleRulesSchema,
  upsertAvailabilityOverrideSchema,
} from '../src/modules/schedule/schedule.validation.js';
import {
  generateTimeSlotsForRange,
  parseUtcDateMidnight,
} from '../src/modules/schedule/schedule.service.js';

describe('Schedule Validation (Zod)', () => {
  it('accepts valid non-overlapping weekly rules', () => {
    const result = updateScheduleRulesSchema.safeParse({
      rules: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '12:00', slotDurationMinutes: 30, isActive: true },
        { dayOfWeek: 1, startTime: '13:00', endTime: '17:00', slotDurationMinutes: 30, isActive: true },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects rule where startTime is not earlier than endTime', () => {
    const result = availabilityRuleInputSchema.safeParse({
      dayOfWeek: 2,
      startTime: '14:00',
      endTime: '14:00',
      slotDurationMinutes: 30,
      isActive: true,
    });
    expect(result.success).toBe(false);
  });

  it('rejects overlapping active rules on the same day', () => {
    const result = updateScheduleRulesSchema.safeParse({
      rules: [
        { dayOfWeek: 3, startTime: '09:00', endTime: '12:00', slotDurationMinutes: 30, isActive: true },
        { dayOfWeek: 3, startTime: '11:30', endTime: '15:00', slotDurationMinutes: 30, isActive: true },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('requires startTime and endTime when override isAvailable is true', () => {
    const missingTimes = upsertAvailabilityOverrideSchema.safeParse({
      date: '2026-12-20',
      isAvailable: true,
    });
    expect(missingTimes.success).toBe(false);

    const dayOff = upsertAvailabilityOverrideSchema.safeParse({
      date: '2026-12-20',
      isAvailable: false,
      reason: 'Holiday',
    });
    expect(dayOff.success).toBe(true);
  });
});

describe('Availability Slot Generation Engine', () => {
  it('generates slots matching dayOfWeek, skips past slots, and marks booked intervals unavailable', () => {
    // 2026-12-14 is a Monday (dayOfWeek = 1)
    const monday = parseUtcDateMidnight('2026-12-14');
    const now = new Date('2026-12-14T09:15:00.000Z'); // 09:00 slot is in the past

    const slots = generateTimeSlotsForRange({
      fromDate: monday,
      days: 1,
      rules: [
        {
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '11:00',
          slotDurationMinutes: 30,
          isActive: true,
        },
      ],
      overrides: [],
      bookedIntervals: [
        {
          startTime: new Date('2026-12-14T10:00:00.000Z'),
          endTime: new Date('2026-12-14T10:30:00.000Z'),
        },
      ],
      now,
    });

    // 09:00 skipped (past), remaining: 09:30 (open), 10:00 (booked), 10:30 (open)
    expect(slots).toHaveLength(3);
    expect(slots[0]).toMatchObject({
      startTime: '2026-12-14T09:30:00.000Z',
      available: true,
    });
    expect(slots[1]).toMatchObject({
      startTime: '2026-12-14T10:00:00.000Z',
      available: false,
    });
    expect(slots[2]).toMatchObject({
      startTime: '2026-12-14T10:30:00.000Z',
      available: true,
    });
  });

  it('respects unavailable and custom-hour date overrides', () => {
    const monday = parseUtcDateMidnight('2026-12-14');
    const now = new Date('2026-12-13T00:00:00.000Z');

    const dayOffSlots = generateTimeSlotsForRange({
      fromDate: monday,
      days: 1,
      rules: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '12:00', slotDurationMinutes: 60, isActive: true },
      ],
      overrides: [
        { date: monday, isAvailable: false, startTime: null, endTime: null },
      ],
      bookedIntervals: [],
      now,
    });
    expect(dayOffSlots).toHaveLength(0);

    const customSlots = generateTimeSlotsForRange({
      fromDate: monday,
      days: 1,
      rules: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 60, isActive: true },
      ],
      overrides: [
        { date: monday, isAvailable: true, startTime: '14:00', endTime: '16:00' },
      ],
      bookedIntervals: [],
      now,
    });
    expect(customSlots).toHaveLength(2);
    expect(customSlots[0].startTime).toBe('2026-12-14T14:00:00.000Z');
    expect(customSlots[1].startTime).toBe('2026-12-14T15:00:00.000Z');
  });
});
