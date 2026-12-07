import { z } from 'zod';

const optionalFollowUpDate = z
  .string()
  .refine(
    (val) => !Number.isNaN(Date.parse(val)),
    'followUpDate must be a valid date string'
  )
  .optional()
  .nullable();

export const updateConsultationNotesSchema = z.object({
  chiefComplaint: z.string().trim().max(500).optional().nullable(),
  doctorNotes: z.string().trim().max(4000).optional().nullable(),
  diagnosisSummary: z.string().trim().max(2000).optional().nullable(),
  recommendations: z.string().trim().max(2000).optional().nullable(),
  followUpDate: optionalFollowUpDate,
});

export const endConsultationSchema = updateConsultationNotesSchema;

export const sendConsultationMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message cannot exceed 2000 characters'),
});

export type UpdateConsultationNotesInput = z.infer<typeof updateConsultationNotesSchema>;
