import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import WebSocket from 'ws';
import { prisma } from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';
import { createSessionToken } from '../src/utils/token.js';
import {
  sendConsultationMessageSchema,
  updateConsultationNotesSchema,
} from '../src/modules/consultations/consultations.validation.js';
import {
  endConsultationSession,
  getOrCreateConsultationSession,
  listPatientConsultationHistory,
  postConsultationMessage,
  saveConsultationNotes,
  startConsultationSession,
} from '../src/modules/consultations/consultations.service.js';
import { attachConsultationWebSocketServer } from '../src/modules/consultations/consultations.ws.js';

describe('Consultation Validation (Zod)', () => {
  it('validates clinical notes and follow-up date', () => {
    const valid = updateConsultationNotesSchema.safeParse({
      chiefComplaint: 'Seasonal allergies',
      doctorNotes: 'Mild rhinitis observed',
      diagnosisSummary: 'Allergic rhinitis',
      recommendations: 'Avoid allergens and stay hydrated',
      followUpDate: '2027-02-01',
    });
    expect(valid.success).toBe(true);

    const invalidDate = updateConsultationNotesSchema.safeParse({
      followUpDate: 'not-a-date',
    });
    expect(invalidDate.success).toBe(false);
  });

  it('validates in-call chat message content', () => {
    expect(sendConsultationMessageSchema.safeParse({ content: 'Hello Doctor' }).success).toBe(true);
    expect(sendConsultationMessageSchema.safeParse({ content: '   ' }).success).toBe(false);
  });
});

describe('Online Consultation Lifecycle, Privacy & WebSocket Signaling', () => {
  const testRunId = Date.now().toString();
  let doctorUserId = '';
  let doctorProfileId = '';
  let patientUserId = '';
  let patientProfileId = '';
  let outsiderUserId = '';
  let videoAppointmentId = '';
  let requestedAppointmentId = '';
  let inPersonAppointmentId = '';

  beforeAll(async () => {
    const pwHash = await hashPassword('TestPass123!');

    const doctor = await prisma.user.create({
      data: {
        name: `Dr. Consult ${testRunId}`,
        email: `doc-consult-${testRunId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'DOCTOR',
        status: 'ACTIVE',
        doctorProfile: {
          create: {
            specialization: 'Dermatology',
            verificationStatus: 'VERIFIED',
            consultationFee: 85,
            yearsOfExperience: 6,
          },
        },
      },
      include: { doctorProfile: true },
    });
    doctorUserId = doctor.id;
    doctorProfileId = doctor.doctorProfile!.id;

    const patient = await prisma.user.create({
      data: {
        name: `Patient Consult ${testRunId}`,
        email: `pat-consult-${testRunId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'PATIENT',
        status: 'ACTIVE',
        patientProfile: {
          create: { bloodGroup: 'O+', allergies: ['Penicillin'] },
        },
      },
      include: { patientProfile: true },
    });
    patientUserId = patient.id;
    patientProfileId = patient.patientProfile!.id;

    const outsider = await prisma.user.create({
      data: {
        name: `Outsider ${testRunId}`,
        email: `outsider-${testRunId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'PATIENT',
        status: 'ACTIVE',
        patientProfile: { create: {} },
      },
    });
    outsiderUserId = outsider.id;

    const baseStart = Date.now() + 3 * 24 * 60 * 60 * 1000;

    const videoAppt = await prisma.appointment.create({
      data: {
        patientProfileId,
        doctorProfileId,
        startTime: new Date(baseStart),
        endTime: new Date(baseStart + 30 * 60_000),
        consultationType: 'VIDEO',
        status: 'CONFIRMED',
        reason: 'Rash evaluation',
      },
    });
    videoAppointmentId = videoAppt.id;

    const requestedAppt = await prisma.appointment.create({
      data: {
        patientProfileId,
        doctorProfileId,
        startTime: new Date(baseStart + 60 * 60_000),
        endTime: new Date(baseStart + 90 * 60_000),
        consultationType: 'VIDEO',
        status: 'REQUESTED',
        reason: 'Pending confirmation',
      },
    });
    requestedAppointmentId = requestedAppt.id;

    const inPersonAppt = await prisma.appointment.create({
      data: {
        patientProfileId,
        doctorProfileId,
        startTime: new Date(baseStart + 120 * 60_000),
        endTime: new Date(baseStart + 150 * 60_000),
        consultationType: 'IN_PERSON',
        status: 'CONFIRMED',
        reason: 'Physical checkup',
      },
    });
    inPersonAppointmentId = inPersonAppt.id;
  });

  afterAll(async () => {
    const ids = [doctorUserId, patientUserId, outsiderUserId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: ids } },
      });
    }
  });

  it('rejects unauthorized access, unconfirmed appointments, and IN_PERSON consultations', async () => {
    await expect(
      getOrCreateConsultationSession(videoAppointmentId, outsiderUserId)
    ).rejects.toThrow(/not a participant/i);

    await expect(
      getOrCreateConsultationSession(requestedAppointmentId, patientUserId)
    ).rejects.toThrow(/unavailable/i);

    await expect(
      getOrCreateConsultationSession(inPersonAppointmentId, patientUserId)
    ).rejects.toThrow(/VIDEO/i);
  });

  it('runs waiting room, WebRTC WebSocket signaling, in-call chat, notes privacy, and summary history', async () => {
    // 1. Patient enters waiting room
    const waitingView = await getOrCreateConsultationSession(videoAppointmentId, patientUserId);
    expect(waitingView.status).toBe('WAITING');
    expect(waitingView.roomId).toMatch(/^mc-/);

    // 2. Patient cannot start consultation or save clinical notes
    await expect(startConsultationSession(videoAppointmentId, patientUserId)).rejects.toThrow(
      /Only the assigned doctor/i
    );
    await expect(
      saveConsultationNotes(videoAppointmentId, patientUserId, { doctorNotes: 'hack' })
    ).rejects.toThrow(/Only the assigned doctor/i);

    // 3. Doctor starts consultation
    const started = await startConsultationSession(videoAppointmentId, doctorUserId);
    expect(started.status).toBe('IN_PROGRESS');
    expect(started.appointment.status).toBe('IN_PROGRESS');

    // 4. Doctor saves internal + patient-facing notes; patient must NOT see doctorNotes
    await saveConsultationNotes(videoAppointmentId, doctorUserId, {
      chiefComplaint: 'Localized forearm rash',
      doctorNotes: 'Private clinical note: mild contact dermatitis',
      diagnosisSummary: 'Contact dermatitis',
      recommendations: 'Use gentle moisturizer and avoid irritant soaps.',
      followUpDate: '2027-01-25',
    });

    const patientRoomView = await getOrCreateConsultationSession(videoAppointmentId, patientUserId);
    expect(patientRoomView.doctorNotes).toBeUndefined();
    expect(patientRoomView.diagnosisSummary).toBe('Contact dermatitis');

    // 5. Real-time WebSocket signaling + chat message persistence
    const server = http.createServer();
    const wss = attachConsultationWebSocketServer(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const [doctorToken, patientToken] = await Promise.all([
      createSessionToken({
        userId: doctorUserId,
        email: `doc-consult-${testRunId}@mediconnect.local`,
        name: `Dr. Consult ${testRunId}`,
        role: 'DOCTOR',
        status: 'ACTIVE',
      }),
      createSessionToken({
        userId: patientUserId,
        email: `pat-consult-${testRunId}@mediconnect.local`,
        name: `Patient Consult ${testRunId}`,
        role: 'PATIENT',
        status: 'ACTIVE',
      }),
    ]);

    const wsUrl = `ws://127.0.0.1:${port}/ws/consultations?appointmentId=${videoAppointmentId}`;
    const docWs = new WebSocket(wsUrl, {
      headers: { Cookie: `mediconnect_session=${doctorToken}` },
    });
    const patWs = new WebSocket(wsUrl, {
      headers: { Cookie: `mediconnect_session=${patientToken}` },
    });

    await Promise.all([
      new Promise<void>((res) => docWs.once('open', () => res())),
      new Promise<void>((res) => patWs.once('open', () => res())),
    ]);

    const receivedOfferPromise = new Promise<Record<string, unknown>>((resolve) => {
      patWs.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (msg.type === 'webrtc-offer') {
          resolve(msg);
        }
      });
    });

    const receivedChatPromise = new Promise<Record<string, unknown>>((resolve) => {
      docWs.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (msg.type === 'chat-message') {
          resolve(msg);
        }
      });
    });

    docWs.send(
      JSON.stringify({
        type: 'webrtc-offer',
        payload: { type: 'offer', sdp: 'v=0-mock-sdp' },
      })
    );
    const forwardedOffer = await receivedOfferPromise;
    expect(forwardedOffer.fromRole).toBe('DOCTOR');
    expect((forwardedOffer.payload as { sdp: string }).sdp).toBe('v=0-mock-sdp');

    patWs.send(
      JSON.stringify({
        type: 'chat-message',
        content: 'Can you see my forearm clearly?',
      })
    );
    const forwardedChat = await receivedChatPromise;
    expect((forwardedChat.message as { content: string }).content).toBe(
      'Can you see my forearm clearly?'
    );

    docWs.close();
    patWs.close();
    await new Promise<void>((resolve) => {
      wss.close(() => server.close(() => resolve()));
    });

    // Also verify REST message fallback works before completion
    const restMsg = await postConsultationMessage(
      videoAppointmentId,
      doctorUserId,
      'Yes, video is clear.'
    );
    expect(restMsg.senderRole).toBe('DOCTOR');

    // 6. Doctor ends consultation and saves final summary -> saved to patient history
    const completed = await endConsultationSession(videoAppointmentId, doctorUserId, {
      diagnosisSummary: 'Mild contact dermatitis (resolved guidance)',
    });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.appointment.status).toBe('COMPLETED');
    expect(completed.endedAt).toBeTruthy();

    // Chat cannot continue once consultation is completed
    await expect(
      postConsultationMessage(videoAppointmentId, patientUserId, 'Late message')
    ).rejects.toThrow(/completed/i);

    // Patient medical record history contains the completed consultation summary (without doctorNotes)
    const history = await listPatientConsultationHistory(patientUserId);
    const record = history.find((r) => r.appointmentId === videoAppointmentId);
    expect(record).toBeDefined();
    expect(record?.diagnosisSummary).toBe('Mild contact dermatitis (resolved guidance)');
    expect(record).not.toHaveProperty('doctorNotes');
  });
});
