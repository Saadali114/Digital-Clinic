import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';
import { createSessionToken } from '../src/utils/token.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/auth.js';
import {
  adminDiseaseInputSchema,
  adminMedicineInputSchema,
  verifyDoctorSchema,
} from '../src/modules/admin/admin.validation.js';

describe('Admin Validation (Zod)', () => {
  it('validates doctor verification and CMS schemas', () => {
    expect(
      verifyDoctorSchema.safeParse({
        verificationStatus: 'VERIFIED',
        verificationNotes: 'License verified against registry.',
      }).success
    ).toBe(true);

    expect(
      adminDiseaseInputSchema.safeParse({
        slug: 'Invalid Slug With Spaces',
        name: 'Test',
        category: 'General',
        summary: 'Summary text long enough',
        whenToSeeDoctor: 'See doctor if severe',
      }).success
    ).toBe(false);

    expect(
      adminMedicineInputSchema.safeParse({
        slug: 'valid-med-slug',
        genericName: 'Test Med',
        drugClass: 'Analgesic',
        summary: 'Summary text long enough for validation',
        dosageGuidance: 'Follow doctor instructions',
      }).success
    ).toBe(true);
  });
});

describe('Phase 7 Admin Tools, Audit Logging & Zero-Leakage Privacy Check', () => {
  const runId = Date.now().toString();
  let adminUserId = '';
  let doctorUserId = '';
  let doctorProfileId = '';
  let patientAUserId = '';
  let patientAProfileId = '';
  let patientBUserId = '';
  let appointmentAId = '';

  let adminCookie = '';
  let doctorCookie = '';
  let patientACookie = '';
  let patientBCookie = '';

  const cmsDiseaseSlug = `cms-test-disease-${runId}`;

  beforeAll(async () => {
    const pwHash = await hashPassword('TestPass123!');

    const admin = await prisma.user.create({
      data: {
        name: `Admin ${runId}`,
        email: `admin-${runId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    adminUserId = admin.id;

    const doctor = await prisma.user.create({
      data: {
        name: `Dr. Pending ${runId}`,
        email: `doc-pending-${runId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'DOCTOR',
        status: 'ACTIVE',
        doctorProfile: {
          create: {
            specialization: 'Neurology',
            verificationStatus: 'PENDING',
            consultationFee: 110,
            yearsOfExperience: 5,
            credentials: {
              create: {
                credentialType: 'MEDICAL_LICENSE',
                documentUrl: 'https://private.storage/secret-license.pdf',
                verificationStatus: 'PENDING',
              },
            },
          },
        },
      },
      include: { doctorProfile: true },
    });
    doctorUserId = doctor.id;
    doctorProfileId = doctor.doctorProfile!.id;

    const patientA = await prisma.user.create({
      data: {
        name: `Patient A ${runId}`,
        email: `patient-a-${runId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'PATIENT',
        status: 'ACTIVE',
        patientProfile: { create: { bloodGroup: 'A+' } },
      },
      include: { patientProfile: true },
    });
    patientAUserId = patientA.id;
    patientAProfileId = patientA.patientProfile!.id;

    const patientB = await prisma.user.create({
      data: {
        name: `Patient B ${runId}`,
        email: `patient-b-${runId}@mediconnect.local`,
        passwordHash: pwHash,
        role: 'PATIENT',
        status: 'ACTIVE',
        patientProfile: { create: { bloodGroup: 'B-' } },
      },
    });
    patientBUserId = patientB.id;

    const startTime = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const appt = await prisma.appointment.create({
      data: {
        patientProfileId: patientAProfileId,
        doctorProfileId,
        startTime,
        endTime: new Date(startTime.getTime() + 30 * 60_000),
        consultationType: 'VIDEO',
        status: 'COMPLETED',
        reason: 'Private neurological consult',
        consultationSession: {
          create: {
            roomId: `mc-priv-${runId}`,
            status: 'COMPLETED',
            doctorNotes: 'CONFIDENTIAL_INTERNAL_DOCTOR_NOTE',
            diagnosisSummary: 'Tension headache',
            recommendations: 'Hydration and rest',
          },
        },
      },
    });
    appointmentAId = appt.id;

    const [admTok, docTok, patATok, patBTok] = await Promise.all([
      createSessionToken({
        userId: adminUserId,
        email: admin.email,
        name: admin.name,
        role: 'ADMIN',
        status: 'ACTIVE',
      }),
      createSessionToken({
        userId: doctorUserId,
        email: doctor.email,
        name: doctor.name,
        role: 'DOCTOR',
        status: 'ACTIVE',
      }),
      createSessionToken({
        userId: patientAUserId,
        email: patientA.email,
        name: patientA.name,
        role: 'PATIENT',
        status: 'ACTIVE',
      }),
      createSessionToken({
        userId: patientBUserId,
        email: patientB.email,
        name: patientB.name,
        role: 'PATIENT',
        status: 'ACTIVE',
      }),
    ]);

    adminCookie = `${SESSION_COOKIE_NAME}=${admTok}`;
    doctorCookie = `${SESSION_COOKIE_NAME}=${docTok}`;
    patientACookie = `${SESSION_COOKIE_NAME}=${patATok}`;
    patientBCookie = `${SESSION_COOKIE_NAME}=${patBTok}`;
  });

  afterAll(async () => {
    await prisma.diseaseArticle.deleteMany({ where: { slug: cmsDiseaseSlug } });
    const userIds = [adminUserId, doctorUserId, patientAUserId, patientBUserId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });
    }
  });

  it('blocks unauthenticated, PATIENT, and DOCTOR access to /api/v1/admin/*', async () => {
    const unauth = await request(app).get('/api/v1/admin/overview');
    expect(unauth.status).toBe(401);

    const asPatient = await request(app)
      .get('/api/v1/admin/doctors')
      .set('Cookie', patientACookie);
    expect(asPatient.status).toBe(403);

    const asDoctor = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Cookie', doctorCookie);
    expect(asDoctor.status).toBe(403);
  });

  it('allows Admin to verify doctor credentials and exposes verified doctor publicly without documentUrl', async () => {
    const verifyRes = await request(app)
      .patch(`/api/v1/admin/doctors/${doctorProfileId}/verify`)
      .set('Cookie', adminCookie)
      .send({
        verificationStatus: 'VERIFIED',
        verificationNotes: 'Medical license validated.',
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.doctor.verificationStatus).toBe('VERIFIED');

    const publicRes = await request(app).get(`/api/v1/doctors/${doctorProfileId}`);
    expect(publicRes.status).toBe(200);
    expect(JSON.stringify(publicRes.body)).not.toContain('secret-license.pdf');
    expect(JSON.stringify(publicRes.body)).not.toContain('documentUrl');
  });

  it('allows Admin CRUD on Medical Library CMS and isolates DRAFT from public endpoints', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/library/diseases')
      .set('Cookie', adminCookie)
      .send({
        slug: cmsDiseaseSlug,
        name: 'CMS Test Condition',
        category: 'General Medicine',
        summary: 'Draft article created via Admin CMS.',
        symptoms: ['Mild fatigue'],
        whenToSeeDoctor: 'Consult if symptoms persist beyond 1 week.',
        reviewStatus: 'DRAFT',
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.disease.id;

    const publicDraft = await request(app).get(`/api/v1/library/diseases/${cmsDiseaseSlug}`);
    expect(publicDraft.status).toBe(404);

    const publishRes = await request(app)
      .patch(`/api/v1/admin/library/diseases/${createdId}`)
      .set('Cookie', adminCookie)
      .send({ reviewStatus: 'PUBLISHED' });
    expect(publishRes.status).toBe(200);

    const publicPublished = await request(app).get(`/api/v1/library/diseases/${cmsDiseaseSlug}`);
    expect(publicPublished.status).toBe(200);

    const deleteRes = await request(app)
      .delete(`/api/v1/admin/library/diseases/${createdId}`)
      .set('Cookie', adminCookie);
    expect(deleteRes.status).toBe(200);
  });

  it('PRIVACY CHECK: guarantees zero leakage of unassigned health records and internal doctorNotes', async () => {
    // 1. Patient B cannot access Patient A user profile, appointment, or consultation room
    const profileAttempt = await request(app)
      .get(`/api/v1/users/${patientAUserId}`)
      .set('Cookie', patientBCookie);
    expect(profileAttempt.status).toBe(403);

    const apptAttempt = await request(app)
      .get(`/api/v1/appointments/${appointmentAId}`)
      .set('Cookie', patientBCookie);
    expect(apptAttempt.status).toBe(403);

    const consultAttempt = await request(app)
      .get(`/api/v1/consultations/${appointmentAId}`)
      .set('Cookie', patientBCookie);
    expect(consultAttempt.status).toBe(403);

    // 2. Patient B's list endpoints must contain zero records from Patient A
    const listApptsB = await request(app)
      .get('/api/v1/appointments')
      .set('Cookie', patientBCookie);
    expect(listApptsB.status).toBe(200);
    expect(
      listApptsB.body.data.some((a: { id: string }) => a.id === appointmentAId)
    ).toBe(false);

    const historyB = await request(app)
      .get('/api/v1/consultations/history')
      .set('Cookie', patientBCookie);
    expect(historyB.status).toBe(200);
    expect(
      historyB.body.records.some((r: { appointmentId: string }) => r.appointmentId === appointmentAId)
    ).toBe(false);

    // 3. Patient A viewing their own room/history never receives internal doctorNotes
    const roomA = await request(app)
      .get(`/api/v1/consultations/${appointmentAId}`)
      .set('Cookie', patientACookie);
    expect(roomA.status).toBe(200);
    expect(JSON.stringify(roomA.body)).not.toContain('CONFIDENTIAL_INTERNAL_DOCTOR_NOTE');

    const historyA = await request(app)
      .get('/api/v1/consultations/history')
      .set('Cookie', patientACookie);
    expect(historyA.status).toBe(200);
    expect(JSON.stringify(historyA.body)).not.toContain('CONFIDENTIAL_INTERNAL_DOCTOR_NOTE');

    // 4. Admin overview returns anonymized counts with zero PHI/clinical leakage
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Cookie', adminCookie);
    expect(overviewRes.status).toBe(200);
    expect(JSON.stringify(overviewRes.body)).not.toContain('CONFIDENTIAL_INTERNAL_DOCTOR_NOTE');
    expect(JSON.stringify(overviewRes.body)).not.toContain(`Patient A ${runId}`);

    // 5. AuditLog recorded PHI access, verification, and denied access events
    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs?limit=50')
      .set('Cookie', adminCookie);
    expect(auditRes.status).toBe(200);

    const actions = (auditRes.body.data as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain('ADMIN_DOCTOR_VERIFY');
    expect(actions).toContain('CONSULTATION_ROOM_VIEW');
    expect(actions).toContain('ACCESS_DENIED');
  });
});
