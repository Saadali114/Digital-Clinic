-- CreateEnum
CREATE TYPE "ArticleReviewStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "DiseaseArticle" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scientificName" TEXT,
    "category" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "symptoms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "causes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "riskFactors" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "prevention" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whenToSeeDoctor" TEXT NOT NULL,
    "recommendedSpecialty" TEXT,
    "reviewStatus" "ArticleReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
    "reviewedBy" TEXT,
    "lastReviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiseaseArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicineArticle" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "genericName" TEXT NOT NULL,
    "brandNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "drugClass" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "indications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dosageGuidance" TEXT NOT NULL,
    "contraindications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sideEffects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "interactions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "warnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requiresPrescription" BOOLEAN NOT NULL DEFAULT true,
    "reviewStatus" "ArticleReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
    "reviewedBy" TEXT,
    "lastReviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicineArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiseaseArticle_slug_key" ON "DiseaseArticle"("slug");

-- CreateIndex
CREATE INDEX "DiseaseArticle_name_idx" ON "DiseaseArticle"("name");

-- CreateIndex
CREATE INDEX "DiseaseArticle_category_idx" ON "DiseaseArticle"("category");

-- CreateIndex
CREATE INDEX "DiseaseArticle_reviewStatus_idx" ON "DiseaseArticle"("reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "MedicineArticle_slug_key" ON "MedicineArticle"("slug");

-- CreateIndex
CREATE INDEX "MedicineArticle_genericName_idx" ON "MedicineArticle"("genericName");

-- CreateIndex
CREATE INDEX "MedicineArticle_drugClass_idx" ON "MedicineArticle"("drugClass");

-- CreateIndex
CREATE INDEX "MedicineArticle_reviewStatus_idx" ON "MedicineArticle"("reviewStatus");
