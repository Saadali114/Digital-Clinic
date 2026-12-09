import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import {
  createAdminDisease,
  createAdminMedicine,
  deleteAdminDisease,
  deleteAdminMedicine,
  getAdminOverview,
  listAdminDiseases,
  listAdminDoctors,
  listAdminMedicines,
  listAuditLogs,
  updateAdminDisease,
  updateAdminMedicine,
  verifyDoctorProfile,
} from './admin.controller.js';

const router = Router();

router.use(requireAuth, requireRole(['ADMIN', 'SUPER_ADMIN']));

router.get('/overview', getAdminOverview);
router.get('/doctors', listAdminDoctors);
router.patch('/doctors/:doctorProfileId/verify', verifyDoctorProfile);

router.get('/library/diseases', listAdminDiseases);
router.post('/library/diseases', createAdminDisease);
router.patch('/library/diseases/:id', updateAdminDisease);
router.delete('/library/diseases/:id', deleteAdminDisease);

router.get('/library/medicines', listAdminMedicines);
router.post('/library/medicines', createAdminMedicine);
router.patch('/library/medicines/:id', updateAdminMedicine);
router.delete('/library/medicines/:id', deleteAdminMedicine);

router.get('/audit-logs', listAuditLogs);

export const adminRoutes = router;
