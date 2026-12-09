import type { Request, Response, NextFunction } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { recordRequestAudit } from '../audit/audit.service.js';
import {
  createAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from './appointments.validation.js';
import {
  createAppointmentWithLock,
  rescheduleAppointmentWithLock,
  serializeAppointment,
  updateAppointmentStatus,
} from './appointments.service.js';

export async function createAppointment(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const input = createAppointmentSchema.parse(req.body);
    const appointment = await createAppointmentWithLock(req.user.userId, input);

    await recordRequestAudit(req, {
      action: 'APPOINTMENT_CREATE',
      resourceType: 'Appointment',
      resourceId: appointment.id,
      metadata: { consultationType: appointment.consultationType },
    });

    res.status(201).json({
      success: true,
      appointment,
    });
  } catch (error) {
    next(error);
  }
}

export async function listMyAppointments(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { scope, status, page, limit } = listAppointmentsQuerySchema.parse(req.query);
    const now = new Date();

    const where: Prisma.AppointmentWhereInput = {};

    if (req.user.role === 'PATIENT') {
      where.patientProfile = { userId: req.user.userId };
    } else if (req.user.role === 'DOCTOR') {
      where.doctorProfile = { userId: req.user.userId };
    }

    if (status) {
      where.status = status;
    }

    if (scope === 'upcoming') {
      where.startTime = { gte: now };
      if (!status) {
        where.status = { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] };
      }
    } else if (scope === 'past') {
      if (!status) {
        where.OR = [
          { startTime: { lt: now } },
          { status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] } },
        ];
      }
    }

    const skip = (page - 1) * limit;
    const orderBy: Prisma.AppointmentOrderByWithRelationInput =
      scope === 'upcoming' ? { startTime: 'asc' } : { startTime: 'desc' };

    const [total, records] = await Promise.all([
      prisma.appointment.count({ where }),
      prisma.appointment.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          patientProfile: {
            select: {
              id: true,
              userId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
          doctorProfile: {
            select: {
              id: true,
              userId: true,
              specialization: true,
              consultationFee: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: records.map(serializeAppointment),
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

export async function getAppointmentById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { id } = req.params;
    const record = await prisma.appointment.findUnique({
      where: { id },
      include: {
        patientProfile: {
          select: {
            id: true,
            userId: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
        doctorProfile: {
          select: {
            id: true,
            userId: true,
            specialization: true,
            consultationFee: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!record) {
      throw new AppError('Appointment not found.', 404);
    }

    const isOwner =
      record.patientProfile.userId === req.user.userId ||
      record.doctorProfile.userId === req.user.userId;
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';

    if (!isOwner && !isAdmin) {
      throw new AppError('Access denied: You cannot view another user appointment.', 403);
    }

    await recordRequestAudit(req, {
      action: 'APPOINTMENT_VIEW',
      resourceType: 'Appointment',
      resourceId: record.id,
    });

    res.status(200).json({
      success: true,
      appointment: serializeAppointment(record),
    });
  } catch (error) {
    next(error);
  }
}

export async function changeAppointmentStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { id } = req.params;
    const parsed = updateAppointmentStatusSchema.parse(req.body);

    const appointment = await updateAppointmentStatus({
      appointmentId: id,
      actorUserId: req.user.userId,
      actorRole: req.user.role,
      targetStatus: parsed.status,
      cancelReason: parsed.cancelReason,
    });

    await recordRequestAudit(req, {
      action: 'APPOINTMENT_STATUS_UPDATE',
      resourceType: 'Appointment',
      resourceId: appointment.id,
      metadata: { targetStatus: parsed.status },
    });

    res.status(200).json({
      success: true,
      appointment,
    });
  } catch (error) {
    next(error);
  }
}

export async function rescheduleAppointment(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const { id } = req.params;
    const parsed = rescheduleAppointmentSchema.parse(req.body);

    const appointment = await rescheduleAppointmentWithLock({
      appointmentId: id,
      actorUserId: req.user.userId,
      newStartTimeIso: parsed.startTime,
    });

    await recordRequestAudit(req, {
      action: 'APPOINTMENT_RESCHEDULE',
      resourceType: 'Appointment',
      resourceId: appointment.id,
    });

    res.status(200).json({
      success: true,
      appointment,
    });
  } catch (error) {
    next(error);
  }
}
