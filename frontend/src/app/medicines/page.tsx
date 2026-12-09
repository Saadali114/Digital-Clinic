import type { Metadata } from 'next';
import Link from 'next/link';
import { fetchMedicinesServer } from '@/lib/serverApi';
import { LibraryFilterBar } from '@/components/library/LibraryFilterBar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Medicine Reference Directory | MediConnect Medical Library',
  description:
    'Browse verified medication monographs including generic & brand names, indications, dosage guidance, contraindications, side effects, and drug interactions.',
};

interface PageProps {
  searchParams: Promise<{
    search?: string;
    drugClass?: string;
    letter?: string;
    prescription?: string;
    page?: string;
  }>;
}

export default async function MedicinesDirectoryPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const search = sp.search || '';
  const drugClass = sp.drugClass || '';
  const letter = (sp.letter || '').toUpperCase();
  const prescription =
    sp.prescription === 'rx' || sp.prescription === 'otc' ? sp.prescription : 'all';
  const page = Math.max(1, parseInt(sp.page || '1', 10) || 1);

  const { data, error } = await fetchMedicinesServer({
    search: search || undefined,
    drugClass: drugClass || undefined,
    letter: letter || undefined,
    prescription,
    page,
    limit: 12,
  });

  const medicines = data?.data || [];
  const drugClasses = data?.drugClasses || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 };

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (drugClass) params.set('drugClass', drugClass);
    if (letter) params.set('letter', letter);
    if (prescription !== 'all') params.set('prescription', prescription);
    if (targetPage > 1) params.set('page', String(targetPage));
    const qs = params.toString();
    return qs ? `/medicines?${qs}` : '/medicines';
  };

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)' }}>
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <span className="section-eyebrow">Medication Monograph Reference</span>
        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
          Medicine Reference Directory
        </h1>
        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', maxWidth: '700px' }}>
          Search generic and brand-name medications to review approved indications, dosage guidance, contraindications, and safety warnings.
        </p>
      </div>

      <div className="alert alert-info" style={{ marginBottom: 'var(--space-6)' }}>
        <span>
          <strong>Medication Safety Notice:</strong> Never start, adjust, or stop any prescribed medication without consulting a licensed physician or pharmacist.
        </span>
      </div>

      <LibraryFilterBar
        basePath="/medicines"
        searchPlaceholder="Search generic name, brand name (e.g., Tylenol), or drug class..."
        filterLabel="Drug Class"
        filterParamName="drugClass"
        filterOptions={drugClasses}
        currentSearch={search}
        currentFilter={drugClass}
        currentLetter={letter}
        currentPrescription={prescription}
        showPrescriptionFilter={true}
      />

      {error ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            Unable to Load Medicine Reference
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            {error}. Ensure the backend server is running and seeded.
          </p>
        </div>
      ) : medicines.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-10)' }}>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            No Matching Medications Found
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
            Try adjusting your search term, letter index, or Rx/OTC filter.
          </p>
          <Link href="/medicines" className="btn btn-primary btn-sm">
            View All Medicines
          </Link>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            <strong>
              {pagination.total} {pagination.total === 1 ? 'Medicine' : 'Medicines'} Found
            </strong>
            <Link href="/diseases" className="nav-link" style={{ fontSize: 'var(--font-size-xs)' }}>
              Switch to Disease Encyclopedia →
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 'var(--space-5)' }}>
            {medicines.map((med) => (
              <article key={med.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)', flexWrap: 'wrap' }}>
                    <span className="badge badge-doctor">{med.drugClass}</span>
                    <span className={`badge ${med.requiresPrescription ? 'badge-admin' : 'badge-patient'}`} style={{ fontSize: '0.68rem' }}>
                      {med.requiresPrescription ? 'Prescription (Rx)' : 'OTC'}
                    </span>
                  </div>

                  <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                    <Link href={`/medicines/${med.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {med.genericName}
                    </Link>
                  </h2>

                  {med.brandNames.length > 0 && (
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)' }}>
                      Brands: {med.brandNames.join(', ')}
                    </div>
                  )}

                  <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-3)' }}>
                    {med.summary}
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-border)' }}>
                  <Link href={`/medicines/${med.slug}`} className="btn btn-outline btn-sm">
                    View Warnings &amp; Dosage →
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'var(--space-4)', marginTop: 'var(--space-8)' }}>
              {pagination.page > 1 && (
                <Link href={buildPageHref(pagination.page - 1)} className="btn btn-secondary btn-sm">
                  ← Previous
                </Link>
              )}
              <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              {pagination.page < pagination.totalPages && (
                <Link href={buildPageHref(pagination.page + 1)} className="btn btn-secondary btn-sm">
                  Next →
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
