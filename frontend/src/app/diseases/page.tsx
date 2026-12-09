import type { Metadata } from 'next';
import Link from 'next/link';
import { fetchDiseasesServer } from '@/lib/serverApi';
import { LibraryFilterBar } from '@/components/library/LibraryFilterBar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Disease Encyclopedia | MediConnect Medical Library',
  description:
    'Search medically reviewed disease and condition guides covering symptoms, causes, risk factors, prevention, and when to consult a doctor.',
};

interface PageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    letter?: string;
    page?: string;
  }>;
}

export default async function DiseasesDirectoryPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const search = sp.search || '';
  const category = sp.category || '';
  const letter = (sp.letter || '').toUpperCase();
  const page = Math.max(1, parseInt(sp.page || '1', 10) || 1);

  const { data, error } = await fetchDiseasesServer({
    search: search || undefined,
    category: category || undefined,
    letter: letter || undefined,
    page,
    limit: 12,
  });

  const diseases = data?.data || [];
  const categories = data?.categories || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 };

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (letter) params.set('letter', letter);
    if (targetPage > 1) params.set('page', String(targetPage));
    const qs = params.toString();
    return qs ? `/diseases?${qs}` : '/diseases';
  };

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)' }}>
      {/* Header */}
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <span className="section-eyebrow">Verified Medical Information Hub</span>
        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
          Disease &amp; Condition Encyclopedia
        </h1>
        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', maxWidth: '700px' }}>
          Explore peer-reviewed medical guides detailing common symptoms, causes, risk factors, and prevention tips.
        </p>
      </div>

      {/* Educational Disclaimer */}
      <div className="alert alert-info" style={{ marginBottom: 'var(--space-6)' }}>
        <span>
          <strong>Educational Resource Only:</strong> Disease guides do not constitute a medical diagnosis. Always consult a licensed clinician for personalized evaluation.
        </span>
      </div>

      <LibraryFilterBar
        basePath="/diseases"
        searchPlaceholder="Search condition name, scientific term, or keyword..."
        filterLabel="Category"
        filterParamName="category"
        filterOptions={categories}
        currentSearch={search}
        currentFilter={category}
        currentLetter={letter}
      />

      {error ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            Unable to Load Disease Library
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            {error}. Ensure the backend server is running and seeded.
          </p>
        </div>
      ) : diseases.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-10)' }}>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            No Matching Conditions Found
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
            Try clearing your search keyword, letter filter, or category selection.
          </p>
          <Link href="/diseases" className="btn btn-primary btn-sm">
            View All Conditions
          </Link>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            <strong>
              {pagination.total} {pagination.total === 1 ? 'Condition' : 'Conditions'} Found
            </strong>
            <Link href="/medicines" className="nav-link" style={{ fontSize: 'var(--font-size-xs)' }}>
              Switch to Medicine Reference →
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 'var(--space-5)' }}>
            {diseases.map((disease) => (
              <article key={disease.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                    <span className="badge badge-doctor">{disease.category}</span>
                    {disease.reviewedBy && (
                      <span className="badge badge-patient" style={{ fontSize: '0.68rem' }}>
                        Medically Reviewed
                      </span>
                    )}
                  </div>

                  <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                    <Link href={`/diseases/${disease.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {disease.name}
                    </Link>
                  </h2>

                  {disease.scientificName && (
                    <div style={{ fontSize: 'var(--font-size-xs)', fontStyle: 'italic', color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)' }}>
                      {disease.scientificName}
                    </div>
                  )}

                  <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-3)' }}>
                    {disease.summary}
                  </p>

                  {disease.symptoms && disease.symptoms.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {disease.symptoms.slice(0, 3).map((sym, idx) => (
                        <span key={idx} className="doctor-pill" style={{ fontSize: '0.7rem' }}>
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-border)' }}>
                  <Link href={`/diseases/${disease.slug}`} className="btn btn-outline btn-sm">
                    Read Clinical Guide →
                  </Link>
                  {disease.recommendedSpecialty && (
                    <Link
                      href={`/doctors?specialty=${encodeURIComponent(disease.recommendedSpecialty)}`}
                      style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-secondary)', fontWeight: 600 }}
                    >
                      Find {disease.recommendedSpecialty}
                    </Link>
                  )}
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
