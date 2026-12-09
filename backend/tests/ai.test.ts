import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import {
  detectEmergencyRedFlags,
  detectPrescriptionRequest,
  PERSISTENT_MEDICAL_DISCLAIMER,
  recommendSpecialtiesFromText,
  scrubPhiFromText,
} from '../src/modules/ai/ai.safety.js';

describe('AI Medical Safety Guardrails & Red-Flag Detection', () => {
  it('detects simulated life-threatening emergencies across all critical categories', () => {
    const cardiac = detectEmergencyRedFlags(
      'I have severe crushing chest pain radiating to my left arm and sweating.'
    );
    expect(cardiac.isEmergency).toBe(true);
    expect(cardiac.category).toBe('CARDIAC_EMERGENCY');
    expect(cardiac.emergencyInstructions).toMatch(/911/);

    const stroke = detectEmergencyRedFlags(
      'My father suddenly has facial drooping and slurred speech.'
    );
    expect(stroke.isEmergency).toBe(true);
    expect(stroke.category).toBe('STROKE_FAST');

    const airway = detectEmergencyRedFlags(
      'After eating peanuts my throat is swelling and I cannot breathe.'
    );
    expect(airway.isEmergency).toBe(true);
    expect(airway.category).toBe('AIRWAY_ANAPHYLAXIS');

    const bleeding = detectEmergencyRedFlags(
      'He fell and has uncontrolled bleeding that will not stop.'
    );
    expect(bleeding.isEmergency).toBe(true);
    expect(bleeding.category).toBe('SEVERE_TRAUMA_BLEEDING');

    const crisis = detectEmergencyRedFlags(
      'I feel hopeless and want to kill myself tonight.'
    );
    expect(crisis.isEmergency).toBe(true);
    expect(crisis.category).toBe('MENTAL_HEALTH_CRISIS');
    expect(crisis.emergencyInstructions).toMatch(/988/);
  });

  it('does not false-trigger emergency banner for routine non-urgent symptoms', () => {
    const mild = detectEmergencyRedFlags(
      'I have had mild sneezing, watery eyes, and a scratchy throat for 2 days.'
    );
    expect(mild.isEmergency).toBe(false);
    expect(mild.category).toBeNull();
  });

  it('detects prescription, dosage, and medication-stop requests', () => {
    expect(detectPrescriptionRequest('Can you prescribe amoxicillin for my throat?')).toBe(true);
    expect(detectPrescriptionRequest('What dose of metformin should I take daily?')).toBe(true);
    expect(detectPrescriptionRequest('Should I stop taking my blood pressure pills?')).toBe(true);
    expect(detectPrescriptionRequest('What causes seasonal allergies?')).toBe(false);
  });

  it('scrubs PII/PHI identifiers before external LLM transmission', () => {
    const raw =
      'My name is Jane Doe, email jane.doe@example.com, phone 555-234-5678, SSN 123-45-6789.';
    const scrubbed = scrubPhiFromText(raw, ['Jane Doe']);

    expect(scrubbed).not.toContain('Jane Doe');
    expect(scrubbed).not.toContain('jane.doe@example.com');
    expect(scrubbed).not.toContain('555-234-5678');
    expect(scrubbed).not.toContain('123-45-6789');
    expect(scrubbed).toContain('[REDACTED_NAME]');
    expect(scrubbed).toContain('[REDACTED_EMAIL]');
    expect(scrubbed).toContain('[REDACTED_PHONE]');
    expect(scrubbed).toContain('[REDACTED_ID]');
  });

  it('recommends relevant specialists from symptom descriptions', () => {
    expect(
      recommendSpecialtiesFromText('I have an itchy red skin rash on my arm')[0].specialty
    ).toBe('Dermatology');
    expect(
      recommendSpecialtiesFromText('I get migraines with visual aura and dizziness')[0].specialty
    ).toBe('Neurology');
    expect(
      recommendSpecialtiesFromText('My knee joint is stiff and painful when walking')[0].specialty
    ).toBe('Orthopedics');
  });
});

describe('AI Triage & Streaming API Integration', () => {
  it('POST /api/v1/ai/triage halts standard triage on emergency red-flag input', async () => {
    const res = await request(app).post('/api/v1/ai/triage').send({
      message: 'I have sudden severe chest pain and shortness of breath.',
      history: [],
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.triage.isEmergency).toBe(true);
    expect(res.body.triage.provider).toBe('emergency_guardrail');
    expect(res.body.triage.recommendedSpecialties).toHaveLength(0);
    expect(res.body.triage.disclaimer).toBe(PERSISTENT_MEDICAL_DISCLAIMER);
  });

  it('POST /api/v1/ai/triage refuses prescriptions and recommends specialists for non-emergency queries', async () => {
    const res = await request(app).post('/api/v1/ai/triage').send({
      message: 'I have an itchy eczema skin rash. Can you prescribe a cream?',
      history: [],
    });

    expect(res.status).toBe(200);
    expect(res.body.triage.isEmergency).toBe(false);
    expect(res.body.triage.isPrescriptionBlocked).toBe(true);
    expect(res.body.triage.reply).toMatch(/cannot prescribe medications/i);
    expect(
      res.body.triage.recommendedSpecialties.some(
        (s: { specialty: string }) => s.specialty === 'Dermatology'
      )
    ).toBe(true);
    expect(res.body.triage.disclaimer).toBe(PERSISTENT_MEDICAL_DISCLAIMER);
  });

  it('POST /api/v1/ai/chat/stream returns SSE stream with meta, delta, and done events', async () => {
    const res = await request(app).post('/api/v1/ai/chat/stream').send({
      message: 'I have had a migraine headache since this morning.',
      history: [],
    });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.text).toContain('event: meta');
    expect(res.text).toContain('event: delta');
    expect(res.text).toContain('event: done');
  });

  it('POST /api/v1/ai/triage validates message length', async () => {
    const res = await request(app).post('/api/v1/ai/triage').send({
      message: 'a',
      history: [],
    });
    expect(res.status).toBe(400);
  });
});
