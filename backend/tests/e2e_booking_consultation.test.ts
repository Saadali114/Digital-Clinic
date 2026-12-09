import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';
import { createSessionToken } from '../src/utils/token.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/auth.js';

describe('E2E HTTP Journey: Registration -> Verification -> Scheduling -> Booking -> Video Consultation', () => {
  const runId = Date.now().toString();
  const doctorEmail = `e2e-doc-${runId}@mediconnect.local`;
  const patientEmail = `e2e-pat-${runId}@mediconnect.local`;
  const adminEmail = `e2e-adm-${runId}@mediconnect.local`;

  let adminUserId = '';
  let doctorUserId = '';
  let patientUserId = '';
  let adminCookie = '';

  const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  const futureDayOfWeek = futureDate.getUTCDay();
  const futureDateStr = futureDate.toISOString().slice(0, 10);

  beforeAll(async () => {
    const pwHash = await hashPassword('E2ePass123!');
    const admin = await prisma.user.create({
      data: {
        name: `E2E Admin ${runId}`,
        email: adminEmail,
        passwordHash: pwHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    adminUserId = admin.id;

    const admToken = await createSessionToken({
      userId: adminUserId,
      email: admin.email,
      name: admin.name,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    adminCookie = `${SESSION_COOKIE_NAME}=${admToken}`;
  });

  afterAll(async () => {
    const userIds = [adminUserId, doctorUserId, patientUserId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
  });

  it('completes full clinic workflow via Express HTTP endpoints with session cookies', async () => {
    // 1. Doctor & Patient register via /api/v1/auth/register
    const docAgent = request.agent(app);
    const docReg = await docAgent.post('/api/v1/auth/register').send({
      name: `E2E Doctor ${runId}`,
      email: doctorEmail,
      password: 'Password123!',
      role: 'DOCTOR',
      specialization: 'Cardiology',
    });
    expect(docReg.status).toBe(201);
    doctorUserId = docReg.body.user.userId;

    const patAgent = request.agent(app);
    const patReg = await patAgent.post('/api/v1/auth/register').send({
      name: `E2E Patient ${runId}`,
      email: patientEmail,
      password: 'Password123!',
      role: 'PATIENT',
    });
    expect(patReg.status).toBe(201);
    patientUserId = patReg.body.user.userId;

    // 2. Doctor fetches own profile and Admin approves verification
    const docMe = await docAgent.get('/api/v1/auth/me');
    expect(docMe.status).toBe(200);
    const doctorProfileId = docMe.body.user.doctorProfile.id;

    const verifyRes = await request(app)
      .patch(`/api/v1/admin/doctors/${doctorProfileId}/verify`)
      .set('Cookie', adminCookie)
      .send({ verificationStatus: 'VERIFIED', verificationNotes: 'E2E Verified' });
    expect(verifyRes.status).toBe(200);

    // 3. Doctor configures recurring schedule for futureDayOfWeek
    const scheduleRes = await docAgent.put('/api/v1/schedule/rules').send({
      rules: [
        {
          dayOfWeek: futureDayOfWeek,
          startTime: '10:00',
          endTime: '12:00',
          slotDurationMinutes: 30,
          isActive: true,
        },
      ],
    });
    expect(scheduleRes.status).toBe(200);

    // 4. Patient discovers verified doctor and fetches open slots
    const slotsRes = await patAgent.get(
      `/api/v1/doctors/${doctorProfileId}/slots?from=${futureDateStr}&days=1`
    );
    expect(slotsRes.status).toBe(200);
    const openSlot = (slotsRes.body.slots as Array<{ startTime: string; available: boolean }>).find(
      (s) => s.available
    );
    expect(openSlot).toBeDefined();

    // 5. Patient reserves the VIDEO appointment
    const bookRes = await patAgent.post('/api/v1/appointments').send({
      doctorProfileId,
      startTime: openSlot!.startTime,
      consultationType: 'VIDEO',
      reason: 'Routine E2E cardiology checkup',
    });
    expect(bookRes.status).toBe(201);
    const appointmentId = bookRes.body.appointment.id;

    // 6. Doctor confirms the appointment
    const confirmRes = await docAgent
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .send({ status: 'CONFIRMED' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.appointment.status).toBe('CONFIRMED');

    // 7. Patient & Doctor enter consultation room, Doctor starts call, exchange chat, save summary
    const patRoomRes = await patAgent.get(`/api/v1/consultations/${appointmentId}`);
    expect(patRoomRes.status).toBe(200);
    expect(patRoomRes.body.consultation.status).toBe('WAITING');

    const startRes = await docAgent.post(`/api/v1/consultations/${appointmentId}/start`);
    expect(startRes.status).toBe(200);
    expect(startRes.body.consultation.status).toBe('IN_PROGRESS');

    const msgRes = await patAgent
      .post(`/api/v1/consultations/${appointmentId}/messages`)
      .send({ content: 'Hello doctor, audio and video are ready.' });
    expect(msgRes.status).toBe(201);

    const endRes = await docAgent.post(`/api/v1/consultations/${appointmentId}/end`).send({
      chiefComplaint: 'Routine checkup',
      doctorNotes: 'INTERNAL_E2E_NOTE_CONFIDENTIAL',
      diagnosisSummary: 'Normal cardiovascular screening',
      recommendations: 'Continue regular exercise',
      followUpDate: '2027-06-01',
    });
    expect(endRes.status).toBe(200);
    expect(endRes.body.consultation.status).toBe('COMPLETED');

    // 8. Patient views Medical Record History (without doctorNotes)
    const historyRes = await patAgent.get('/api/v1/consultations/history');
    expect(historyRes.status).toBe(200);
    const rec = (historyRes.body.records as Array<{ appointmentId: string; diagnosisSummary: string }>).find(
      (r) => r.appointmentId === appointmentId
    );
    expect(rec?.diagnosisSummary).toBe('Normal cardiovascular screening');
    expect(JSON.stringify(historyRes.body)).not.toContain('INTERNAL_E2E_NOTE_CONFIDENTIAL');
  });
});
