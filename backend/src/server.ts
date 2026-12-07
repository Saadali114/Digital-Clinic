import { app } from './app.js';
import { env } from './config/env.js';
import { processUpcomingAppointmentReminders } from './modules/notifications/notifications.service.js';
import { attachConsultationWebSocketServer } from './modules/consultations/consultations.ws.js';

const REMINDER_POLL_INTERVAL_MS = 60_000;

const server = app.listen(env.PORT, () => {
  console.log(`[MediConnect Backend] API server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  console.log(`[MediConnect Backend] Base URL: http://localhost:${env.PORT}/api/v1`);
  console.log(`[MediConnect Backend] WebSocket Signaling: ws://localhost:${env.PORT}/ws/consultations`);
  console.log(`[MediConnect Backend] Allowed CORS Origin: ${env.CORS_ORIGIN}`);
});

const consultationWss = attachConsultationWebSocketServer(server);

let reminderTimer: NodeJS.Timeout | null = null;
if (env.NODE_ENV !== 'test') {
  reminderTimer = setInterval(() => {
    processUpcomingAppointmentReminders(15).catch((err) => {
      console.error('[Reminder Poller Error]', err instanceof Error ? err.message : err);
    });
  }, REMINDER_POLL_INTERVAL_MS);
  reminderTimer.unref();
}

process.on('SIGTERM', () => {
  console.log('[MediConnect Backend] SIGTERM received. Shutting down gracefully...');
  if (reminderTimer) {
    clearInterval(reminderTimer);
  }
  consultationWss.close();
  server.close(() => {
    console.log('[MediConnect Backend] Server closed.');
    process.exit(0);
  });
});

export default server;
