import { PrismaClient } from '@prisma/client';
import { DISEASE_SEED_DATA, MEDICINE_SEED_DATA } from './seedData.js';

const prisma = new PrismaClient();

const REVIEW_DATE = new Date('2026-12-01T00:00:00.000Z');
const REVIEWER = 'MediConnect Clinical Editorial Board';

async function main() {
  console.log('Seeding MediConnect Disease Encyclopedia & Medicine Reference Libraries...');

  for (const disease of DISEASE_SEED_DATA) {
    await prisma.diseaseArticle.upsert({
      where: { slug: disease.slug },
      update: {
        ...disease,
        reviewStatus: 'PUBLISHED',
        reviewedBy: REVIEWER,
        lastReviewedAt: REVIEW_DATE,
      },
      create: {
        ...disease,
        reviewStatus: 'PUBLISHED',
        reviewedBy: REVIEWER,
        lastReviewedAt: REVIEW_DATE,
      },
    });
  }

  for (const medicine of MEDICINE_SEED_DATA) {
    await prisma.medicineArticle.upsert({
      where: { slug: medicine.slug },
      update: {
        ...medicine,
        reviewStatus: 'PUBLISHED',
        reviewedBy: REVIEWER,
        lastReviewedAt: REVIEW_DATE,
      },
      create: {
        ...medicine,
        reviewStatus: 'PUBLISHED',
        reviewedBy: REVIEWER,
        lastReviewedAt: REVIEW_DATE,
      },
    });
  }

  console.log(
    `Seed complete: ${DISEASE_SEED_DATA.length} diseases and ${MEDICINE_SEED_DATA.length} medicines synced.`
  );
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
