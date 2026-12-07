import { z } from 'zod';

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function timeToMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

export const availabilityRuleInputSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(TIME_HH_MM_REGEX, 'startTime must be in HH:MM 24-hour format'),
    endTime: z.string().regex(TIME_HH_MM_REGEX, 'endTime must be in HH:MM 24-hour format'),
    slotDurationMinutes: z.number().int().min(15).max(120).default(30),
    isActive: z.boolean().default(true),
  })
  .refine((rule) => timeToMinutes(rule.startTime) < timeToMinutes(rule.endTime), {
    message: 'startTime must be earlier than endTime',
    path: ['endTime'],
  })
  .refine(
    (rule) => timeToMinutes(rule.endTime) - timeToMinutes(rule.startTime) >= rule.slotDurationMinutes,
    {
      message: 'Time window must be at least as long as slotDurationMinutes',
      path: ['slotDurationMinutes'],
    }
  );

export const updateScheduleRulesSchema = z
  .object({
    rules: z.array(availabilityRuleInputSchema).max(42),
  })
  .refine(
    (data) => {
      const byDay = new Map<number, Array<{ start: number; end: number }>>();
      for (const rule of data.rules) {
        if (!rule.isActive) continue;
        const start = timeToMinutes(rule.startTime);
        const end = timeToMinutes(rule.endTime);
        const list = byDay.get(rule.dayOfWeek) ?? [];
        for (const existing of list) {
          if (start < existing.end && end > existing.start) {
            return false;
          }
        }
        list.push({ start, end });
        byDay.set(rule.dayOfWeek, list);
      }
      return true;
    },
    {
      message: 'Active availability rules on the same day cannot overlap',
      path: ['rules'],
    }
  );

export const upsertAvailabilityOverrideSchema = z
  .object({
    date: z.string().regex(DATE_YYYY_MM_DD_REGEX, 'date must be in YYYY-MM-DD format'),
    isAvailable: z.boolean(),
    startTime: z.string().regex(TIME_HH_MM_REGEX, 'startTime must be in HH:MM format').optional().nullable(),
    endTime: z.string().regex(TIME_HH_MM_DD_OR_EMPTY(), 'endTime must be in HH:MM format').optional().nullable(),
    reason: z.string().trim().max(200).optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.isAvailable) {
        if (!data.startTime || !data.endTime) return false;
        return timeToMinutes(data.startTime) < timeToMinutes(data.endTime);
      }
      return true;
    },
    {
      message: 'Custom available override requires valid startTime earlier than endTime',
      path: ['startTime'],
    }
  );

function TIME_HH_MM_DD_OR_EMPTY() {
  return TIME_HH_MM_REGEX;
}

export const slotsQuerySchema = z.object({
  from: z
    .string()
    .regex(DATE_YYYY_MM_DD_REGEX, 'from must be in YYYY-MM-DD format')
    .optional(),
  days: z.coerce.number().int().min(1).max(14).default(7),
});

export type AvailabilityRuleInput = z.infer<typeof availabilityRuleInputSchema>;
export type UpsertAvailabilityOverrideInput = z.infer<typeof upsertAvailabilityOverrideSchema>;
