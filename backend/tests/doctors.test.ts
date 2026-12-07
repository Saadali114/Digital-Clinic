import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { doctorQuerySchema } from '../src/modules/doctors/doctors.validation.js';

describe('Doctor Directory Query Validation (Zod)', () => {
  it('should accept valid query parameters', () => {
    const query = {
      search: 'Cardiology',
      specialty: 'Cardiology',
      minFee: '50',
      maxFee: '200',
      sort: 'fee_asc',
      page: '2',
      limit: '15',
    };

    const result = doctorQuerySchema.safeParse(query);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(15);
      expect(result.data.minFee).toBe(50);
      expect(result.data.maxFee).toBe(200);
      expect(result.data.sort).toBe('fee_asc');
    }
  });

  it('should reject when minFee is greater than maxFee', () => {
    const query = {
      minFee: '300',
      maxFee: '100',
    };

    const result = doctorQuerySchema.safeParse(query);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.minFee).toBeDefined();
    }
  });

  it('should reject negative page numbers or limit greater than 50', () => {
    const queryInvalidPage = { page: '0' };
    const queryInvalidLimit = { limit: '99' };

    expect(doctorQuerySchema.safeParse(queryInvalidPage).success).toBe(false);
    expect(doctorQuerySchema.safeParse(queryInvalidLimit).success).toBe(false);
  });

  it('should apply safe defaults for missing page, limit, and sort', () => {
    const result = doctorQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(12);
      expect(result.data.sort).toBe('experience_desc');
    }
  });
});

describe('Doctor Discovery Endpoints Integration', () => {
  it('GET /api/v1/doctors — should return 200 with data array and pagination', async () => {
    const res = await request(app).get('/api/v1/doctors');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toBeDefined();
    expect(res.body.pagination.page).toBe(1);
    expect(res.body.pagination.limit).toBe(12);
  });

  it('GET /api/v1/doctors — should return 400 on invalid query parameters', async () => {
    const res = await request(app).get('/api/v1/doctors?minFee=500&maxFee=100');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details).toHaveProperty('minFee');
  });

  it('GET /api/v1/specialties — should return 200 with specialties list', async () => {
    const res = await request(app).get('/api/v1/specialties');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.specialties)).toBe(true);
  });

  it('GET /api/v1/doctors/:id — should return 404 for nonexistent doctor without leaking details', async () => {
    const res = await request(app).get('/api/v1/doctors/nonexistent-id-0000-0000');

    expect(res.status).toBe(404);
    expect(res.body.error).toContain('not found');
  });

  it('GET /api/v1 — should return root API discovery payload', async () => {
    const res = await request(app).get('/api/v1');

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('MediConnect API');
    expect(res.body.version).toBe('v1');
    expect(res.body.endpoints).toHaveProperty('doctors');
  });

  it('SECURITY: Doctor responses must NEVER contain passwords, tokens, or private document URLs', async () => {
    const res = await request(app).get('/api/v1/doctors');

    expect(res.status).toBe(200);
    if (res.body.data.length > 0) {
      for (const doctor of res.body.data) {
        expect(doctor).not.toHaveProperty('password');
        expect(doctor).not.toHaveProperty('passwordHash');
        expect(doctor).not.toHaveProperty('documentUrl');
        expect(doctor).not.toHaveProperty('email');
      }
    }
  });
});
