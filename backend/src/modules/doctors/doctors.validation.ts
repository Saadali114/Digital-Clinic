import { z } from 'zod';

export const doctorQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  specialty: z.string().trim().max(100).optional(),
  minFee: z.coerce.number().min(0, 'minFee must be non-negative').max(100000).optional(),
  maxFee: z.coerce.number().min(0, 'maxFee must be non-negative').max(100000).optional(),
  sort: z.enum(['experience_desc', 'fee_asc', 'fee_desc', 'name_asc']).default('experience_desc'),
  page: z.coerce.number().int().min(1, 'page must be at least 1').default(1),
  limit: z.coerce.number().int().min(1, 'limit must be at least 1').max(50, 'limit cannot exceed 50').default(12),
}).refine(
  (data) => {
    if (data.minFee !== undefined && data.maxFee !== undefined) {
      return data.minFee <= data.maxFee;
    }
    return true;
  },
  {
    message: 'minFee cannot be greater than maxFee',
    path: ['minFee'],
  }
);

export type DoctorQueryParams = z.infer<typeof doctorQuerySchema>;
