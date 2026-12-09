import { Router } from 'express';
import { healthRoutes } from '../modules/health/health.routes.js';
import { authRoutes } from '../modules/auth/auth.routes.js';
import { userRoutes } from '../modules/users/users.routes.js';
import { doctorRoutes } from '../modules/doctors/doctors.routes.js';
import { scheduleRoutes } from '../modules/schedule/schedule.routes.js';
import { appointmentRoutes } from '../modules/appointments/appointments.routes.js';
import { notificationRoutes } from '../modules/notifications/notifications.routes.js';
import { consultationRoutes } from '../modules/consultations/consultations.routes.js';
import { libraryRoutes } from '../modules/library/library.routes.js';
import { aiRoutes } from '../modules/ai/ai.routes.js';
import { adminRoutes } from '../modules/admin/admin.routes.js';
import { getPublicSpecialties } from '../modules/doctors/doctors.controller.js';

const apiV1Router = Router();

// Informational root discovery route for /api/v1
apiV1Router.get('/', (_req, res) => {
  res.status(200).json({
    name: 'MediConnect API',
    version: 'v1',
    status: 'operational',
    endpoints: {
      health: '/api/v1/health',
      auth: {
        register: '/api/v1/auth/register',
        login: '/api/v1/auth/login',
        logout: '/api/v1/auth/logout',
        me: '/api/v1/auth/me',
      },
      doctors: {
        list: '/api/v1/doctors',
        specialties: '/api/v1/specialties',
        profile: '/api/v1/doctors/:id',
        slots: '/api/v1/doctors/:id/slots',
      },
      schedule: '/api/v1/schedule',
      appointments: '/api/v1/appointments',
      consultations: '/api/v1/consultations',
      library: {
        diseases: '/api/v1/library/diseases',
        medicines: '/api/v1/library/medicines',
      },
      ai: {
        triage: '/api/v1/ai/triage',
        stream: '/api/v1/ai/chat/stream',
      },
      admin: '/api/v1/admin',
      notifications: '/api/v1/notifications',
      users: '/api/v1/users/:id',
    },
  });
});

apiV1Router.use('/health', healthRoutes);
apiV1Router.use('/auth', authRoutes);
apiV1Router.use('/users', userRoutes);
apiV1Router.use('/doctors', doctorRoutes);
apiV1Router.use('/schedule', scheduleRoutes);
apiV1Router.use('/appointments', appointmentRoutes);
apiV1Router.use('/consultations', consultationRoutes);
apiV1Router.use('/library', libraryRoutes);
apiV1Router.use('/ai', aiRoutes);
apiV1Router.use('/admin', adminRoutes);
apiV1Router.use('/notifications', notificationRoutes);
apiV1Router.get('/specialties', getPublicSpecialties);

export { apiV1Router };
