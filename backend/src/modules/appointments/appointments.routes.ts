import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import {
  changeAppointmentStatus,
  createAppointment,
  getAppointmentById,
  listMyAppointments,
  rescheduleAppointment,
} from './appointments.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/', requireRole(['PATIENT']), createAppointment);
router.get(
  '/',
  requireRole(['PATIENT', 'DOCTOR', 'ADMIN', 'SUPER_ADMIN']),
  listMyAppointments
);
router.get('/:id', getAppointmentById);
router.patch('/:id/status', requireRole(['PATIENT', 'DOCTOR']), changeAppointmentStatus);
router.patch('/:id/reschedule', requireRole(['PATIENT', 'DOCTOR']), rescheduleAppointment);

export const appointmentRoutes = router;
