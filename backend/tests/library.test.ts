import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import {
  diseaseQuerySchema,
  medicineQuerySchema,
} from '../src/modules/library/library.validation.js';
import { DISEASE_SEED_DATA, MEDICINE_SEED_DATA } from '../prisma/seedData.js';

describe('Medical Library Query Validation (Zod)', () => {
  it('validates and normalizes disease query parameters', () => {
    const parsed = diseaseQuerySchema.safeParse({
      search: 'diabetes',
      category: 'Endocrine',
      letter: 't',
      page: '1',
      limit: '10',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.letter).toBe('T');
      expect(parsed.data.limit).toBe(10);
    }

    expect(diseaseQuerySchema.safeParse({ letter: 'AB' }).success).toBe(false);
  });

  it('validates medicine query parameters including prescription filter', () => {
    const parsed = medicineQuerySchema.safeParse({
      search: 'Tylenol',
      prescription: 'otc',
      letter: 'a',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.prescription).toBe('otc');
      expect(parsed.data.letter).toBe('A');
    }

    expect(medicineQuerySchema.safeParse({ prescription: 'invalid' }).success).toBe(false);
  });

  it('seed datasets contain unique slugs and required clinical guidance', () => {
    const diseaseSlugs = new Set(DISEASE_SEED_DATA.map((d) => d.slug));
    const medSlugs = new Set(MEDICINE_SEED_DATA.map((m) => m.slug));

    expect(diseaseSlugs.size).toBe(DISEASE_SEED_DATA.length);
    expect(medSlugs.size).toBe(MEDICINE_SEED_DATA.length);
    expect(DISEASE_SEED_DATA.every((d) => d.symptoms.length > 0 && d.whenToSeeDoctor.length > 10)).toBe(true);
    expect(MEDICINE_SEED_DATA.every((m) => m.warnings.length > 0 && m.dosageGuidance.length > 10)).toBe(true);
  });
});

describe('Medical Library API Integration', () => {
  const runId = Date.now().toString();
  const draftDiseaseSlug = `draft-condition-${runId}`;
  const draftMedicineSlug = `draft-medicine-${runId}`;

  beforeAll(async () => {
    await prisma.diseaseArticle.create({
      data: {
        slug: draftDiseaseSlug,
        name: 'Draft Unpublished Condition',
        category: 'Test',
        summary: 'Should not appear in public endpoints',
        whenToSeeDoctor: 'Test only',
        reviewStatus: 'DRAFT',
      },
    });

    await prisma.medicineArticle.create({
      data: {
        slug: draftMedicineSlug,
        genericName: 'Draft Unpublished Drug',
        drugClass: 'Test',
        summary: 'Should not appear in public endpoints',
        dosageGuidance: 'Test only',
        reviewStatus: 'DRAFT',
      },
    });
  });

  afterAll(async () => {
    await prisma.diseaseArticle.deleteMany({ where: { slug: draftDiseaseSlug } });
    await prisma.medicineArticle.deleteMany({ where: { slug: draftMedicineSlug } });
  });

  it('GET /api/v1/library/diseases returns published diseases and excludes DRAFT entries', async () => {
    const res = await request(app).get('/api/v1/library/diseases');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some((d: { slug: string }) => d.slug === draftDiseaseSlug)).toBe(false);
  });

  it('GET /api/v1/library/diseases/:slugOrId filters out DRAFT and nonexistent entries with 404', async () => {
    const draftRes = await request(app).get(`/api/v1/library/diseases/${draftDiseaseSlug}`);
    expect(draftRes.status).toBe(404);

    const missingRes = await request(app).get('/api/v1/library/diseases/nonexistent-slug-xyz');
    expect(missingRes.status).toBe(404);
  });

  it('GET /api/v1/library/medicines returns published medicines and excludes DRAFT entries', async () => {
    const res = await request(app).get('/api/v1/library/medicines?prescription=otc');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some((m: { slug: string }) => m.slug === draftMedicineSlug)).toBe(false);
    for (const med of res.body.data as Array<{ requiresPrescription: boolean }>) {
      expect(med.requiresPrescription).toBe(false);
    }
  });

  it('GET /api/v1/library/medicines/:slugOrId returns 404 for DRAFT or nonexistent medicine', async () => {
    const draftRes = await request(app).get(`/api/v1/library/medicines/${draftMedicineSlug}`);
    expect(draftRes.status).toBe(404);
  });
});
