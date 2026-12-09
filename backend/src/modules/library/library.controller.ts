import type { Request, Response, NextFunction } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { diseaseQuerySchema, medicineQuerySchema } from './library.validation.js';

export async function listDiseases(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { search, category, letter, page, limit } = diseaseQuerySchema.parse(req.query);

    const where: Prisma.DiseaseArticleWhereInput = {
      reviewStatus: 'PUBLISHED',
    };

    if (category) {
      where.category = { equals: category, mode: 'insensitive' };
    }

    if (letter) {
      where.name = { startsWith: letter, mode: 'insensitive' };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { scientificName: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, records, categoryRows] = await Promise.all([
      prisma.diseaseArticle.count({ where }),
      prisma.diseaseArticle.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
        select: {
          id: true,
          slug: true,
          name: true,
          scientificName: true,
          category: true,
          summary: true,
          symptoms: true,
          recommendedSpecialty: true,
          reviewStatus: true,
          reviewedBy: true,
          lastReviewedAt: true,
        },
      }),
      prisma.diseaseArticle.findMany({
        where: { reviewStatus: 'PUBLISHED' },
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: records,
      categories: categoryRows.map((c) => c.category),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getDiseaseBySlugOrId(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { slugOrId } = req.params;

    const disease = await prisma.diseaseArticle.findFirst({
      where: {
        OR: [{ slug: slugOrId }, { id: slugOrId }],
        reviewStatus: 'PUBLISHED',
      },
    });

    if (!disease) {
      throw new AppError('Disease article not found.', 404);
    }

    res.status(200).json({
      success: true,
      disease,
    });
  } catch (error) {
    next(error);
  }
}

export async function listMedicines(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { search, drugClass, letter, prescription, page, limit } =
      medicineQuerySchema.parse(req.query);

    const where: Prisma.MedicineArticleWhereInput = {
      reviewStatus: 'PUBLISHED',
    };

    if (drugClass) {
      where.drugClass = { equals: drugClass, mode: 'insensitive' };
    }

    if (letter) {
      where.genericName = { startsWith: letter, mode: 'insensitive' };
    }

    if (prescription === 'rx') {
      where.requiresPrescription = true;
    } else if (prescription === 'otc') {
      where.requiresPrescription = false;
    }

    if (search) {
      const titleCaseSearch =
        search.charAt(0).toUpperCase() + search.slice(1).toLowerCase();
      where.OR = [
        { genericName: { contains: search, mode: 'insensitive' } },
        { drugClass: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
        { brandNames: { hasSome: [search, search.toLowerCase(), titleCaseSearch] } },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, records, classRows] = await Promise.all([
      prisma.medicineArticle.count({ where }),
      prisma.medicineArticle.findMany({
        where,
        orderBy: { genericName: 'asc' },
        skip,
        take: limit,
        select: {
          id: true,
          slug: true,
          genericName: true,
          brandNames: true,
          drugClass: true,
          summary: true,
          indications: true,
          requiresPrescription: true,
          reviewStatus: true,
          reviewedBy: true,
          lastReviewedAt: true,
        },
      }),
      prisma.medicineArticle.findMany({
        where: { reviewStatus: 'PUBLISHED' },
        select: { drugClass: true },
        distinct: ['drugClass'],
        orderBy: { drugClass: 'asc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: records,
      drugClasses: classRows.map((c) => c.drugClass),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMedicineBySlugOrId(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { slugOrId } = req.params;

    const medicine = await prisma.medicineArticle.findFirst({
      where: {
        OR: [{ slug: slugOrId }, { id: slugOrId }],
        reviewStatus: 'PUBLISHED',
      },
    });

    if (!medicine) {
      throw new AppError('Medicine reference article not found.', 404);
    }

    res.status(200).json({
      success: true,
      medicine,
    });
  } catch (error) {
    next(error);
  }
}
