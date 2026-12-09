import { z } from 'zod';

const LETTER_REGEX = /^[A-Za-z]$/;

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const diseaseQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  category: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  letter: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(LETTER_REGEX, 'letter must be a single A-Z character')
      .transform((v) => v.toUpperCase())
      .optional()
  ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const medicineQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  drugClass: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  letter: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(LETTER_REGEX, 'letter must be a single A-Z character')
      .transform((v) => v.toUpperCase())
      .optional()
  ),
  prescription: z.enum(['all', 'rx', 'otc']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type DiseaseQueryParams = z.infer<typeof diseaseQuerySchema>;
export type MedicineQueryParams = z.infer<typeof medicineQuerySchema>;
