import type { Request, Response, NextFunction } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { doctorQuerySchema } from './doctors.validation.js';
import { AppError } from '../../middleware/errorHandler.js';

export async function getPublicDoctors(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parseResult = doctorQuerySchema.safeParse(req.query);

    if (!parseResult.success) {
      const errorDetails: Record<string, string[]> = {};
      parseResult.error.errors.forEach((err) => {
        const field = err.path.join('.') || 'query';
        if (!errorDetails[field]) {
          errorDetails[field] = [];
        }
        errorDetails[field].push(err.message);
      });

      res.status(400).json({
        error: 'Validation failed',
        details: errorDetails,
      });
      return;
    }

    const { search, specialty, minFee, maxFee, sort, page, limit } = parseResult.data;

    // Public visibility guard: Only ACTIVE user accounts with VERIFIED doctor status
    const where: Prisma.DoctorProfileWhereInput = {
      verificationStatus: 'VERIFIED',
      user: {
        status: 'ACTIVE',
        role: 'DOCTOR',
      },
    };

    if (specialty) {
      where.specialization = {
        equals: specialty,
        mode: 'insensitive',
      };
    }

    if (search) {
      where.OR = [
        {
          specialization: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          user: {
            name: {
              contains: search,
              mode: 'insensitive',
            },
          },
        },
      ];
    }

    if (minFee !== undefined || maxFee !== undefined) {
      where.consultationFee = {
        gte: minFee !== undefined ? minFee : undefined,
        lte: maxFee !== undefined ? maxFee : undefined,
      };
    }

    // Determine ordering
    let orderBy: Prisma.DoctorProfileOrderByWithRelationInput;
    switch (sort) {
      case 'fee_asc':
        orderBy = { consultationFee: 'asc' };
        break;
      case 'fee_desc':
        orderBy = { consultationFee: 'desc' };
        break;
      case 'name_asc':
        orderBy = { user: { name: 'asc' } };
        break;
      case 'experience_desc':
      default:
        orderBy = { yearsOfExperience: 'desc' };
        break;
    }

    const skip = (page - 1) * limit;

    const [total, records] = await Promise.all([
      prisma.doctorProfile.count({ where }),
      prisma.doctorProfile.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          specialization: true,
          qualifications: true,
          yearsOfExperience: true,
          consultationFee: true,
          verificationStatus: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
    ]);

    // Format safe response DTO
    const doctors = records.map((doc) => ({
      id: doc.id,
      userId: doc.userId,
      name: doc.user.name,
      specialization: doc.specialization,
      qualifications: doc.qualifications,
      yearsOfExperience: doc.yearsOfExperience,
      consultationFee: Number(doc.consultationFee),
      verificationStatus: doc.verificationStatus,
      createdAt: doc.createdAt,
    }));

    res.status(200).json({
      success: true,
      data: doctors,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getPublicDoctorById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Strict visibility check: Only ACTIVE and VERIFIED accounts
    const doc = await prisma.doctorProfile.findFirst({
      where: {
        OR: [{ id }, { userId: id }],
        verificationStatus: 'VERIFIED',
        user: {
          status: 'ACTIVE',
          role: 'DOCTOR',
        },
      },
      select: {
        id: true,
        userId: true,
        specialization: true,
        qualifications: true,
        yearsOfExperience: true,
        consultationFee: true,
        verificationStatus: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        credentials: {
          where: {
            verificationStatus: 'VERIFIED',
          },
          select: {
            id: true,
            credentialType: true,
            verificationStatus: true,
            verifiedAt: true,
            // Exclude documentUrl to preserve sensitive medical document privacy
          },
        },
      },
    });

    if (!doc) {
      throw new AppError('Doctor profile not found or is currently not publicly available.', 404);
    }

    const doctor = {
      id: doc.id,
      userId: doc.userId,
      name: doc.user.name,
      specialization: doc.specialization,
      qualifications: doc.qualifications,
      yearsOfExperience: doc.yearsOfExperience,
      consultationFee: Number(doc.consultationFee),
      verificationStatus: doc.verificationStatus,
      createdAt: doc.createdAt,
      verifiedCredentials: doc.credentials,
    };

    res.status(200).json({
      success: true,
      doctor,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPublicSpecialties(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doctors = await prisma.doctorProfile.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        user: {
          status: 'ACTIVE',
          role: 'DOCTOR',
        },
      },
      select: {
        specialization: true,
      },
      distinct: ['specialization'],
      orderBy: {
        specialization: 'asc',
      },
    });

    const specialties = doctors.map((d) => d.specialization);

    res.status(200).json({
      success: true,
      specialties,
    });
  } catch (error) {
    next(error);
  }
}
