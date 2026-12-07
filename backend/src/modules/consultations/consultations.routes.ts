import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import {
  createConsultationMessage,
  endConsultation,
  getConsultationRoom,
  getPatientMedicalRecordHistory,
  startConsultation,
  updateConsultationNotes,
} from './consultations.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/history', requireRole(['PATIENT']), getPatientMedicalRecordHistory);
router.get('/:appointmentId', requireRole(['PATIENT', 'DOCTOR']), getConsultationRoom);
router.post('/:appointmentId/start', requireRole(['DOCTOR']), startConsultation);
router.patch('/:appointmentId/notes', requireRole(['DOCTOR']), updateConsultationNotes);
router.post('/:appointmentId/end', requireRole(['DOCTOR']), endConsultation);
router.post('/:appointmentId/messages', requireRole(['PATIENT', 'DOCTOR']), createConsultationMessage);

export const consultationRoutes = router;
