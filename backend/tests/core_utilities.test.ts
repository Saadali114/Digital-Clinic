import { describe, it, expect } from 'vitest';
import type { Request } from 'express';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { createSessionToken, verifySessionToken } from '../src/utils/token.js';
import { extractRequestIp, extractUserAgent } from '../src/modules/audit/audit.service.js';
import { formatAppointmentTimeLabel } from '../src/modules/notifications/notifications.service.js';
import { timeToMinutes } from '../src/modules/schedule/schedule.validation.js';
import {
  formatUtcDate,
  parseUtcDateMidnight,
} from '../src/modules/schedule/schedule.service.js';
import {
  detectEmergencyRedFlags,
  scrubPhiFromText,
} from '../src/modules/ai/ai.safety.js';

describe('Core Utilities Unit Suite', () => {
  it('password hashing produces distinct salted hashes and verifies correctly', async () => {
    const h1 = await hashPassword('ClinicianPass!2026');
    const h2 = await hashPassword('ClinicianPass!2026');

    expect(h1).not.toBe(h2);
    expect(await verifyPassword('ClinicianPass!2026', h1)).toBe(true);
    expect(await verifyPassword('WrongPass!2026', h1)).toBe(false);
  });

  it('session JWT signing embeds role/userId and rejects tampered tokens', async () => {
    const token = await createSessionToken({
      userId: 'user-123',
      email: 'doc@clinic.test',
      name: 'Dr. Test',
      role: 'DOCTOR',
      status: 'ACTIVE',
    });

    const decoded = await verifySessionToken(token);
    expect(decoded).toMatchObject({
      userId: 'user-123',
      role: 'DOCTOR',
      status: 'ACTIVE',
    });

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it('audit request helpers extract forwarded IP and truncate long user agents', () => {
    const reqWithProxy = {
      headers: {
        'x-forwarded-for': '203.0.113.10, 10.0.0.1',
        'user-agent': 'A'.repeat(400),
      },
      ip: '127.0.0.1',
    } as unknown as Request;

    expect(extractRequestIp(reqWithProxy)).toBe('203.0.113.10');
    expect(extractUserAgent(reqWithProxy)?.length).toBe(250);

    const reqDirect = {
      headers: {},
      ip: '192.168.1.5',
    } as unknown as Request;
    expect(extractRequestIp(reqDirect)).toBe('192.168.1.5');
    expect(extractUserAgent(reqDirect)).toBeNull();
  });

  it('schedule and notification date utilities format UTC values deterministically', () => {
    expect(timeToMinutes('09:30')).toBe(570);
    expect(timeToMinutes('00:00')).toBe(0);

    const d = parseUtcDateMidnight('2027-03-15');
    expect(formatUtcDate(d)).toBe('2027-03-15');

    const label = formatAppointmentTimeLabel(new Date('2027-03-15T14:30:00.000Z'));
    expect(label).toContain('UTC');
    expect(label).toContain('2027');
  });

  it('AI safety helpers scrub PHI identifiers and catch emergency phrases', () => {
    const scrubbed = scrubPhiFromText('Contact alice@mail.com or 415-555-0199', ['Alice Smith']);
    expect(scrubbed).not.toContain('alice@mail.com');
    expect(scrubbed).not.toContain('415-555-0199');
    expect(detectEmergencyRedFlags('Having severe chest pain and sweating').isEmergency).toBe(true);
  });
});
