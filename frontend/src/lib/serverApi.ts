import type {
  DiseaseArticleDetail,
  DiseaseSummary,
  MedicineArticleDetail,
  MedicineSummary,
  PaginationMeta,
} from '@/types';

const SERVER_API_BASE =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:5000/api/v1';

async function fetchServerJson<T>(path: string): Promise<{ data: T | null; error: string | null }> {
  try {
    const res = await fetch(`${SERVER_API_BASE}${path}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return { data: null, error: `Request failed with status ${res.status}` };
    }
    const json = (await res.json()) as T;
    return { data: json, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Unable to reach medical library service.',
    };
  }
}

export async function fetchDiseasesServer(params: {
  search?: string;
  category?: string;
  letter?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.category) sp.set('category', params.category);
  if (params.letter) sp.set('letter', params.letter);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();

  return fetchServerJson<{
    success: boolean;
    data: DiseaseSummary[];
    categories: string[];
    pagination: PaginationMeta;
  }>(`/library/diseases${qs ? `?${qs}` : ''}`);
}

export async function fetchDiseaseDetailServer(slugOrId: string) {
  return fetchServerJson<{
    success: boolean;
    disease: DiseaseArticleDetail;
  }>(`/library/diseases/${encodeURIComponent(slugOrId)}`);
}

export async function fetchMedicinesServer(params: {
  search?: string;
  drugClass?: string;
  letter?: string;
  prescription?: 'all' | 'rx' | 'otc';
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.drugClass) sp.set('drugClass', params.drugClass);
  if (params.letter) sp.set('letter', params.letter);
  if (params.prescription) sp.set('prescription', params.prescription);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();

  return fetchServerJson<{
    success: boolean;
    data: MedicineSummary[];
    drugClasses: string[];
    pagination: PaginationMeta;
  }>(`/library/medicines${qs ? `?${qs}` : ''}`);
}

export async function fetchMedicineDetailServer(slugOrId: string) {
  return fetchServerJson<{
    success: boolean;
    medicine: MedicineArticleDetail;
  }>(`/library/medicines/${encodeURIComponent(slugOrId)}`);
}
