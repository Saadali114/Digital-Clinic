import { z } from 'zod';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const adminDoctorsQuerySchema = z.object({
  status: z.enum(['ALL', 'PENDING', 'VERIFIED', 'REJECTED']).default('ALL'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const verifyDoctorSchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'PENDING']),
  verificationNotes: z.string().trim().max(500).optional().nullable(),
});

export const adminDiseaseInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(SLUG_REGEX, 'slug must be lowercase alphanumeric with hyphens'),
  name: z.string().trim().min(2).max(160),
  scientificName: z.string().trim().max(160).optional().nullable(),
  category: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(10).max(1500),
  symptoms: z.array(z.string().trim().min(1)).default([]),
  causes: z.array(z.string().trim().min(1)).default([]),
  riskFactors: z.array(z.string().trim().min(1)).default([]),
  prevention: z.array(z.string().trim().min(1)).default([]),
  whenToSeeDoctor: z.string().trim().min(5).max(1500),
  recommendedSpecialty: z.string().trim().max(100).optional().nullable(),
  reviewStatus: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  reviewedBy: z.string().trim().max(160).optional().nullable(),
});

export const adminDiseaseUpdateSchema = adminDiseaseInputSchema.partial();

export const adminMedicineInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(SLUG_REGEX, 'slug must be lowercase alphanumeric with hyphens'),
  genericName: z.string().trim().min(2).max(160),
  brandNames: z.array(z.string().trim().min(1)).default([]),
  drugClass: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(10).max(1500),
  indications: z.array(z.string().trim().min(1)).default([]),
  dosageGuidance: z.string().trim().min(5).max(2000),
  contraindications: z.array(z.string().trim().min(1)).default([]),
  sideEffects: z.array(z.string().trim().min(1)).default([]),
  interactions: z.array(z.string().trim().min(1)).default([]),
  warnings: z.array(z.string().trim().min(1)).default([]),
  requiresPrescription: z.boolean().default(true),
  reviewStatus: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  reviewedBy: z.string().trim().max(160).optional().nullable(),
});

export const adminMedicineUpdateSchema = adminMedicineInputSchema.partial();

export const auditLogsQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  resourceType: z.string().trim().max(80).optional(),
  userId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
