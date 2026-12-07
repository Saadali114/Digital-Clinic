import { z } from 'zod';

export const createAppointmentSchema = z.object({
  doctorProfileId: z.string().uuid('doctorProfileId must be a valid UUID'),
  startTime: z
    .string()
    .datetime({ message: 'startTime must be a valid ISO-8601 datetime string' }),
  consultationType: z.enum(['VIDEO', 'IN_PERSON']).default('VIDEO'),
  reason: z
    .string()
    .trim()
    .min(3, 'Please enter a brief consultation reason (at least 3 characters)')
    .max(500, 'Reason cannot exceed 500 characters'),
});

export const listAppointmentsQuerySchema = z.object({
  scope: z.enum(['upcoming', 'past', 'all']).default('all'),
  status: z
    .enum(['REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  cancelReason: z.string().trim().max(300).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  startTime: z
    .string()
    .datetime({ message: 'startTime must be a valid ISO-8601 datetime string' }),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
