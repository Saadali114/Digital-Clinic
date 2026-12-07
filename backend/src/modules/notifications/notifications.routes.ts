import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);

export const notificationRoutes = router;
