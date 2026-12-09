import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { createNotification } from '../notifications/notifications.service.js';
import { recordRequestAudit } from '../audit/audit.service.js';
import {
  adminDiseaseInputSchema,
  adminDiseaseUpdateSchema,
  adminDoctorsQuerySchema,
  adminMedicineInputSchema,
  adminMedicineUpdateSchema,
  auditLogsQuerySchema,
  verifyDoctorSchema,
} from './admin.validation.js';

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export async function getAdminOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalPatients,
      totalDoctors,
      verifiedDoctors,
      pendingDoctors,
      totalAppointments,
      completedConsultations,
      publishedDiseases,
      publishedMedicines,
      totalAuditLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'PATIENT' } }),
      prisma.doctorProfile.count(),
      prisma.doctorProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
      prisma.doctorProfile.count({ where: { verificationStatus: 'PENDING' } }),
      prisma.appointment.count(),
      prisma.consultationSession.count({ where: { status: 'COMPLETED' } }),
      prisma.diseaseArticle.count({ where: { reviewStatus: 'PUBLISHED' } }),
      prisma.medicineArticle.count({ where: { reviewStatus: 'PUBLISHED' } }),
      prisma.auditLog.count(),
    ]);

    // Strictly anonymized operational metrics — zero PHI or clinical notes
    res.status(200).json({
      success: true,
      overview: {
        totalPatients,
        totalDoctors,
        verifiedDoctors,
        pendingDoctors,
        totalAppointments,
        completedConsultations,
        publishedDiseases,
        publishedMedicines,
        totalAuditLogs,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminDoctors(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { status, search, page, limit } = adminDoctorsQuerySchema.parse(req.query);

    const where: Prisma.DoctorProfileWhereInput = {};
    if (status !== 'ALL') {
      where.verificationStatus = status;
    }

    if (search) {
      where.OR = [
        { specialization: { contains: search, mode: 'insensitive' } },
        { user: { name: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, records] = await Promise.all([
      prisma.doctorProfile.count({ where }),
      prisma.doctorProfile.findMany({
        where,
        orderBy: [{ verificationStatus: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              createdAt: true,
            },
          },
          credentials: {
            select: {
              id: true,
              credentialType: true,
              verificationStatus: true,
              verifiedAt: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: records.map((doc) => ({
        ...doc,
        consultationFee: Number(doc.consultationFee),
      })),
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

export async function verifyDoctorProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { doctorProfileId } = req.params;
    const input = verifyDoctorSchema.parse(req.body);

    const existing = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!existing) {
      throw new AppError('Doctor profile not found.', 404);
    }

    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const profile = await tx.doctorProfile.update({
        where: { id: doctorProfileId },
        data: {
          verificationStatus: input.verificationStatus,
          verificationNotes: input.verificationNotes ?? null,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, status: true },
          },
          credentials: {
            select: {
              id: true,
              credentialType: true,
              verificationStatus: true,
              verifiedAt: true,
            },
          },
        },
      });

      if (input.verificationStatus === 'VERIFIED' || input.verificationStatus === 'REJECTED') {
        await tx.doctorCredential.updateMany({
          where: { doctorProfileId },
          data: {
            verificationStatus: input.verificationStatus,
            verifiedAt: input.verificationStatus === 'VERIFIED' ? now : null,
          },
        });
      }

      await createNotification(tx, {
        userId: existing.userId,
        type: 'SYSTEM',
        title:
          input.verificationStatus === 'VERIFIED'
            ? 'Practitioner Credentials Verified'
            : input.verificationStatus === 'REJECTED'
            ? 'Credential Review Update'
            : 'Credential Review Reset to Pending',
        message:
          input.verificationStatus === 'VERIFIED'
            ? 'Your medical credentials have been approved. Your profile is now live in the MediConnect public directory.'
            : input.verificationNotes
            ? `Your verification status is now ${input.verificationStatus}. Notes: ${input.verificationNotes}`
            : `Your practitioner verification status was updated to ${input.verificationStatus}.`,
      });

      return profile;
    });

    await recordRequestAudit(req, {
      action: 'ADMIN_DOCTOR_VERIFY',
      resourceType: 'DoctorProfile',
      resourceId: doctorProfileId,
      metadata: {
        verificationStatus: input.verificationStatus,
      },
    });

    res.status(200).json({
      success: true,
      doctor: {
        ...updated,
        consultationFee: Number(updated.consultationFee),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Admin Library CMS — Diseases
// ============================================================================

export async function listAdminDiseases(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const diseases = await prisma.diseaseArticle.findMany({
      orderBy: [{ reviewStatus: 'asc' }, { name: 'asc' }],
    });
    res.status(200).json({ success: true, data: diseases });
  } catch (error) {
    next(error);
  }
}

export async function createAdminDisease(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = adminDiseaseInputSchema.parse(req.body);
    const disease = await prisma.diseaseArticle.create({
      data: {
        ...parsed,
        reviewedBy: parsed.reviewedBy || req.user?.name || 'MediConnect Admin',
        lastReviewedAt: parsed.reviewStatus === 'PUBLISHED' ? new Date() : null,
      },
    });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_CREATE',
      resourceType: 'DiseaseArticle',
      resourceId: disease.id,
      metadata: { slug: disease.slug },
    });

    res.status(201).json({ success: true, disease });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      next(new AppError('A disease article with this slug already exists.', 409));
      return;
    }
    next(error);
  }
}

export async function updateAdminDisease(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = adminDiseaseUpdateSchema.parse(req.body);

    const existing = await prisma.diseaseArticle.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Disease article not found.', 404);
    }

    const disease = await prisma.diseaseArticle.update({
      where: { id },
      data: {
        ...parsed,
        ...(parsed.reviewStatus === 'PUBLISHED' ? { lastReviewedAt: new Date() } : {}),
      },
    });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_UPDATE',
      resourceType: 'DiseaseArticle',
      resourceId: disease.id,
      metadata: { slug: disease.slug, reviewStatus: disease.reviewStatus },
    });

    res.status(200).json({ success: true, disease });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      next(new AppError('A disease article with this slug already exists.', 409));
      return;
    }
    next(error);
  }
}

export async function deleteAdminDisease(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const existing = await prisma.diseaseArticle.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Disease article not found.', 404);
    }

    await prisma.diseaseArticle.delete({ where: { id } });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_DELETE',
      resourceType: 'DiseaseArticle',
      resourceId: id,
      metadata: { slug: existing.slug },
    });

    res.status(200).json({ success: true, message: 'Disease article deleted.' });
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Admin Library CMS — Medicines
// ============================================================================

export async function listAdminMedicines(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const medicines = await prisma.medicineArticle.findMany({
      orderBy: [{ reviewStatus: 'asc' }, { genericName: 'asc' }],
    });
    res.status(200).json({ success: true, data: medicines });
  } catch (error) {
    next(error);
  }
}

export async function createAdminMedicine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = adminMedicineInputSchema.parse(req.body);
    const medicine = await prisma.medicineArticle.create({
      data: {
        ...parsed,
        reviewedBy: parsed.reviewedBy || req.user?.name || 'MediConnect Admin',
        lastReviewedAt: parsed.reviewStatus === 'PUBLISHED' ? new Date() : null,
      },
    });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_CREATE',
      resourceType: 'MedicineArticle',
      resourceId: medicine.id,
      metadata: { slug: medicine.slug },
    });

    res.status(201).json({ success: true, medicine });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      next(new AppError('A medicine article with this slug already exists.', 409));
      return;
    }
    next(error);
  }
}

export async function updateAdminMedicine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = adminMedicineUpdateSchema.parse(req.body);

    const existing = await prisma.medicineArticle.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Medicine article not found.', 404);
    }

    const medicine = await prisma.medicineArticle.update({
      where: { id },
      data: {
        ...parsed,
        ...(parsed.reviewStatus === 'PUBLISHED' ? { lastReviewedAt: new Date() } : {}),
      },
    });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_UPDATE',
      resourceType: 'MedicineArticle',
      resourceId: medicine.id,
      metadata: { slug: medicine.slug, reviewStatus: medicine.reviewStatus },
    });

    res.status(200).json({ success: true, medicine });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      next(new AppError('A medicine article with this slug already exists.', 409));
      return;
    }
    next(error);
  }
}

export async function deleteAdminMedicine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const existing = await prisma.medicineArticle.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Medicine article not found.', 404);
    }

    await prisma.medicineArticle.delete({ where: { id } });

    await recordRequestAudit(req, {
      action: 'ADMIN_LIBRARY_DELETE',
      resourceType: 'MedicineArticle',
      resourceId: id,
      metadata: { slug: existing.slug },
    });

    res.status(200).json({ success: true, message: 'Medicine article deleted.' });
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Admin Security Audit Logs Viewer
// ============================================================================

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { action, resourceType, userId, page, limit } = auditLogsQuerySchema.parse(req.query);

    const where: Prisma.AuditLogWhereInput = {};
    if (action) where.action = action;
    if (resourceType) where.resourceType = resourceType;
    if (userId) where.userId = userId;

    const skip = (page - 1) * limit;

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
        },
      }),
    ]);

    await recordRequestAudit(req, {
      action: 'ADMIN_AUDIT_LOG_VIEW',
      resourceType: 'AuditLog',
      metadata: { page, limit },
    });

    res.status(200).json({
      success: true,
      data: logs,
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
