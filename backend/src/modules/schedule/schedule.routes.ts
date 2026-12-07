import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import {
  deleteMyScheduleOverride,
  getMySchedule,
  updateMyScheduleRules,
  upsertMyScheduleOverride,
} from './schedule.controller.js';

const router = Router();

router.use(requireAuth, requireRole(['DOCTOR']));

router.get('/', getMySchedule);
router.put('/rules', updateMyScheduleRules);
router.put('/overrides', upsertMyScheduleOverride);
router.delete('/overrides/:id', deleteMyScheduleOverride);

export const scheduleRoutes = router;
