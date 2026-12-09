import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchDiseaseDetailServer } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await fetchDiseaseDetailServer(slug);

  if (!data?.disease) {
    return {
      title: 'Condition Not Found | MediConnect',
    };
  }

  const d = data.disease;
  return {
    title: `${d.name} — Symptoms, Causes & Prevention | MediConnect`,
    description: d.summary,
    openGraph: {
      title: `${d.name} | MediConnect Disease Encyclopedia`,
      description: d.summary,
      type: 'article',
    },
  };
}

export default async function DiseaseDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { data } = await fetchDiseaseDetailServer(slug);

  if (!data?.disease) {
    notFound();
  }

  const disease = data.disease;

  // Structured Schema.org MedicalCondition JSON-LD for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalCondition',
    name: disease.name,
    alternateName: disease.scientificName || undefined,
    description: disease.summary,
    signOrSymptom: disease.symptoms.map((s) => ({
      '@type': 'MedicalSymptom',
      name: s,
    })),
    riskFactor: disease.riskFactors.map((r) => ({
      '@type': 'MedicalRiskFactor',
      name: r,
    })),
    primaryPrevention: disease.prevention.map((p) => ({
      '@type': 'LifestyleModification',
      name: p,
    })),
    relevantSpecialty: disease.recommendedSpecialty
      ? { '@type': 'MedicalSpecialty', name: disease.recommendedSpecialty }
      : undefined,
    lastReviewed: disease.lastReviewedAt || disease.updatedAt,
  };

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)', maxWidth: '940px' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" style={{ marginBottom: 'var(--space-6)', fontSize: 'var(--font-size-sm)' }}>
        <Link href="/diseases" style={{ color: 'var(--color-text-muted)' }}>
          ← Back to Disease Encyclopedia
        </Link>
      </nav>

      {/* Clinical Header Card */}
      <header className="card" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-8)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
          <span className="badge badge-doctor">{disease.category}</span>
          <span className="badge badge-patient">
            {disease.reviewedBy ? `Reviewed by ${disease.reviewedBy}` : 'Medically Reviewed'}
            {disease.lastReviewedAt
              ? ` • ${new Date(disease.lastReviewedAt).toLocaleDateString()}`
              : ''}
          </span>
        </div>

        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-1)' }}>
          {disease.name}
        </h1>

        {disease.scientificName && (
          <p style={{ fontSize: 'var(--font-size-sm)', fontStyle: 'italic', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
            Clinical / Scientific Term: {disease.scientificName}
          </p>
        )}

        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
          {disease.summary}
        </p>
      </header>

      {/* When to See a Doctor Alert */}
      <section className="alert alert-danger" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-5)' }} aria-labelledby="when-to-see-doctor">
        <div>
          <h2 id="when-to-see-doctor" style={{ fontSize: 'var(--font-size-base)', fontWeight: 'var(--font-weight-bold)', marginBottom: '4px' }}>
            When to See a Doctor or Seek Urgent Care
          </h2>
          <p style={{ margin: 0, lineHeight: 'var(--line-height-relaxed)' }}>
            {disease.whenToSeeDoctor}
          </p>
        </div>
      </section>

      {/* Clinical Sections Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)', marginBottom: 'var(--space-6)' }}>
        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Common Symptoms
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {disease.symptoms.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Underlying Causes
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {disease.causes.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Risk Factors
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {disease.riskFactors.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Prevention &amp; Self-Care
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {disease.prevention.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Specialist CTA */}
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: '4px' }}>
            Need Professional Clinical Guidance?
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
            Book a consultation with a verified{' '}
            <strong>{disease.recommendedSpecialty || 'General Medicine'}</strong> specialist on MediConnect.
          </p>
        </div>
        <Link
          href={
            disease.recommendedSpecialty
              ? `/doctors?specialty=${encodeURIComponent(disease.recommendedSpecialty)}`
              : '/doctors'
          }
          className="btn btn-primary"
        >
          Find {disease.recommendedSpecialty || 'Doctors'} →
        </Link>
      </section>
    </div>
  );
}
