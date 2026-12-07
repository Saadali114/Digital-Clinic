import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  slotsQuerySchema,
  updateScheduleRulesSchema,
  upsertAvailabilityOverrideSchema,
} from './schedule.validation.js';
import {
  getDoctorSlots,
  parseUtcDateMidnight,
} from './schedule.service.js';

async function getDoctorProfileByUserId(userId: string) {
  const doctorProfile = await prisma.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, userId: true, verificationStatus: true },
  });

  if (!doctorProfile) {
    throw new AppError('Doctor profile not found for this account.', 404);
  }

  return doctorProfile;
}

export async function getMySchedule(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const doctor = await getDoctorProfileByUserId(req.user.userId);

    const [rules, overrides] = await Promise.all([
      prisma.availabilityRule.findMany({
        where: { doctorProfileId: doctor.id },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      prisma.availabilityOverride.findMany({
        where: {
          doctorProfileId: doctor.id,
          date: { gte: parseUtcDateMidnight(new Date().toISOString().slice(0, 10)) },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      doctorProfileId: doctor.id,
      rules,
      overrides: overrides.map((ov) => ({
        ...ov,
        date: ov.date.toISOString().slice(0, 10),
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyScheduleRules(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const parsed = updateScheduleRulesSchema.parse(req.body);
    const doctor = await getDoctorProfileByUserId(req.user.userId);

    const updatedRules = await prisma.$transaction(async (tx) => {
      await tx.availabilityRule.deleteMany({
        where: { doctorProfileId: doctor.id },
      });

      if (parsed.rules.length === 0) {
        return [];
      }

      await tx.availabilityRule.createMany({
        data: parsed.rules.map((rule) => ({
          doctorProfileId: doctor.id,
          dayOfWeek: rule.dayOfWeek,
          startTime: rule.startTime,
          endTime: rule.endTime,
          slotDurationMinutes: rule.slotDurationMinutes,
          isActive: rule.isActive,
        })),
      });

      return tx.availabilityRule.findMany({
        where: { doctorProfileId: doctor.id },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });

    res.status(200).json({
      success: true,
      rules: updatedRules,
    });
  } catch (error) {
    next(error);
  }
}

export async function upsertMyScheduleOverride(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const parsed = upsertAvailabilityOverrideSchema.parse(req.body);
    const doctor = await getDoctorProfileByUserId(req.user.userId);
    const dateValue = parseUtcDateMidnight(parsed.date);

    const override = await prisma.availabilityOverride.upsert({
      where: {
        doctorProfileId_date: {
          doctorProfileId: doctor.id,
          date: dateValue,
        },
      },
      update: {
        isAvailable: parsed.isAvailable,
        startTime: parsed.isAvailable ? parsed.startTime ?? null : null,
        endTime: parsed.isAvailable ? parsed.endTime ?? null : null,
        reason: parsed.reason ?? null,
      },
      create: {
        doctorProfileId: doctor.id,
        date: dateValue,
        isAvailable: parsed.isAvailable,
        startTime: parsed.isAvailable ? parsed.startTime ?? null : null,
        endTime: parsed.isAvailable ? parsed.endTime ?? null : null,
        reason: parsed.reason ?? null,
      },
    });

    res.status(200).json({
      success: true,
      override: {
        ...override,
        date: override.date.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMyScheduleOverride(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { id } = req.params;
    const doctor = await getDoctorProfileByUserId(req.user.userId);

    const existing = await prisma.availabilityOverride.findUnique({
      where: { id },
      select: { id: true, doctorProfileId: true },
    });

    if (!existing) {
      throw new AppError('Schedule override not found.', 404);
    }

    if (existing.doctorProfileId !== doctor.id) {
      throw new AppError('Access denied: You cannot delete another doctor schedule override.', 403);
    }

    await prisma.availabilityOverride.delete({
      where: { id },
    });

    res.status(200).json({
      success: true,
      message: 'Schedule override removed.',
    });
  } catch (error) {
    next(error);
  }
}

export async function getPublicDoctorSlots(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const parsedQuery = slotsQuerySchema.parse(req.query);

    const result = await getDoctorSlots(id, parsedQuery.from, parsedQuery.days);

    if (!result) {
      throw new AppError('Doctor profile not found or is currently not publicly available.', 404);
    }

    res.status(200).json({
      success: true,
      timezone: result.timezone,
      slots: result.slots,
    });
  } catch (error) {
    next(error);
  }
}
