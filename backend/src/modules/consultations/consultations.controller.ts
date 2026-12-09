import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../middleware/errorHandler.js';
import { recordRequestAudit } from '../audit/audit.service.js';
import {
  endConsultationSchema,
  sendConsultationMessageSchema,
  updateConsultationNotesSchema,
} from './consultations.validation.js';
import {
  endConsultationSession,
  getOrCreateConsultationSession,
  listPatientConsultationHistory,
  postConsultationMessage,
  saveConsultationNotes,
  startConsultationSession,
} from './consultations.service.js';
import { broadcastConsultationEvent } from './consultations.ws.js';

export async function getConsultationRoom(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const { appointmentId } = req.params;
    const consultation = await getOrCreateConsultationSession(
      appointmentId,
      req.user.userId
    );

    await recordRequestAudit(req, {
      action: 'CONSULTATION_ROOM_VIEW',
      resourceType: 'ConsultationSession',
      resourceId: consultation.id,
    });

    res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    next(error);
  }
}

export async function startConsultation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const { appointmentId } = req.params;
    const consultation = await startConsultationSession(
      appointmentId,
      req.user.userId
    );

    broadcastConsultationEvent(appointmentId, {
      type: 'session-status',
      status: consultation.status,
      startedAt: consultation.startedAt,
    });

    res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateConsultationNotes(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const { appointmentId } = req.params;
    const parsed = updateConsultationNotesSchema.parse(req.body);
    const consultation = await saveConsultationNotes(
      appointmentId,
      req.user.userId,
      parsed
    );

    await recordRequestAudit(req, {
      action: 'CONSULTATION_NOTES_SAVE',
      resourceType: 'ConsultationSession',
      resourceId: consultation.id,
    });

    res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    next(error);
  }
}

export async function endConsultation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const { appointmentId } = req.params;
    const parsed = endConsultationSchema.parse(req.body ?? {});
    const consultation = await endConsultationSession(
      appointmentId,
      req.user.userId,
      parsed
    );

    await recordRequestAudit(req, {
      action: 'CONSULTATION_END',
      resourceType: 'ConsultationSession',
      resourceId: consultation.id,
    });

    broadcastConsultationEvent(appointmentId, {
      type: 'session-status',
      status: 'COMPLETED',
      endedAt: consultation.endedAt,
    });

    res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    next(error);
  }
}

export async function createConsultationMessage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const { appointmentId } = req.params;
    const parsed = sendConsultationMessageSchema.parse(req.body);
    const message = await postConsultationMessage(
      appointmentId,
      req.user.userId,
      parsed.content
    );

    broadcastConsultationEvent(appointmentId, {
      type: 'chat-message',
      message,
    });

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPatientMedicalRecordHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const records = await listPatientConsultationHistory(req.user.userId);

    await recordRequestAudit(req, {
      action: 'MEDICAL_HISTORY_VIEW',
      resourceType: 'ConsultationSession',
      metadata: { recordCount: records.length },
    });

    res.status(200).json({
      success: true,
      records,
    });
  } catch (error) {
    next(error);
  }
}
