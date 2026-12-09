import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchMedicineDetailServer } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await fetchMedicineDetailServer(slug);

  if (!data?.medicine) {
    return {
      title: 'Medicine Not Found | MediConnect',
    };
  }

  const m = data.medicine;
  return {
    title: `${m.genericName} (${m.brandNames.join(', ') || m.drugClass}) — Dosage & Warnings | MediConnect`,
    description: m.summary,
    openGraph: {
      title: `${m.genericName} | MediConnect Medicine Reference`,
      description: m.summary,
      type: 'article',
    },
  };
}

export default async function MedicineDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { data } = await fetchMedicineDetailServer(slug);

  if (!data?.medicine) {
    notFound();
  }

  const medicine = data.medicine;

  // Structured Schema.org Drug JSON-LD for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Drug',
    name: medicine.genericName,
    nonProprietaryName: medicine.genericName,
    alternateName: medicine.brandNames,
    drugClass: {
      '@type': 'DrugClass',
      name: medicine.drugClass,
    },
    description: medicine.summary,
    prescriptionStatus: medicine.requiresPrescription
      ? 'https://schema.org/PrescriptionOnly'
      : 'https://schema.org/OTC',
    warning: medicine.warnings.join(' '),
    interactingDrug: medicine.interactions.map((item) => ({
      '@type': 'Drug',
      name: item,
    })),
  };

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)', maxWidth: '940px' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" style={{ marginBottom: 'var(--space-6)', fontSize: 'var(--font-size-sm)' }}>
        <Link href="/medicines" style={{ color: 'var(--color-text-muted)' }}>
          ← Back to Medicine Reference Directory
        </Link>
      </nav>

      {/* Monograph Header */}
      <header className="card" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-8)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <span className="badge badge-doctor">{medicine.drugClass}</span>
            <span className={`badge ${medicine.requiresPrescription ? 'badge-admin' : 'badge-patient'}`}>
              {medicine.requiresPrescription ? 'Prescription Required (Rx)' : 'Over-the-Counter (OTC)'}
            </span>
          </div>
          <span className="badge badge-patient">
            {medicine.reviewedBy ? `Reviewed by ${medicine.reviewedBy}` : 'Medically Reviewed'}
          </span>
        </div>

        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-1)' }}>
          {medicine.genericName}
        </h1>

        {medicine.brandNames.length > 0 && (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
            Common Brand Names: <strong>{medicine.brandNames.join(', ')}</strong>
          </p>
        )}

        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
          {medicine.summary}
        </p>
      </header>

      {/* Safety Warnings Callout */}
      {medicine.warnings.length > 0 && (
        <section className="alert alert-danger" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-5)', flexDirection: 'column' }} aria-labelledby="med-warnings">
          <h2 id="med-warnings" style={{ fontSize: 'var(--font-size-base)', fontWeight: 'var(--font-weight-bold)', margin: 0 }}>
            Important Safety Warnings
          </h2>
          <ul style={{ paddingLeft: '1.2rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {medicine.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Dosage Guidance */}
      <section className="card" style={{ marginBottom: 'var(--space-6)' }}>
        <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
          General Dosage Guidance
        </h2>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', margin: 0 }}>
          {medicine.dosageGuidance}
        </p>
      </section>

      {/* Structured Monograph Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)', marginBottom: 'var(--space-6)' }}>
        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Approved Indications
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {medicine.indications.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Contraindications (Do Not Use If)
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {medicine.contraindications.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Potential Side Effects
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {medicine.sideEffects.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Drug &amp; Food Interactions
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            {medicine.interactions.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Persistent Disclaimer + Doctor Consultation CTA */}
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
        <div style={{ maxWidth: '580px' }}>
          <h2 style={{ fontSize: 'var(--font-size-base)', fontWeight: 'var(--font-weight-bold)', marginBottom: '4px' }}>
            Questions About This Medication?
          </h2>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: 0, lineHeight: 'var(--line-height-relaxed)' }}>
            Information provided here is educational and does not replace professional medical or pharmaceutical advice. Consult a verified MediConnect clinician for personalized dosage or interaction review.
          </p>
        </div>
        <Link href="/doctors" className="btn btn-primary btn-sm">
          Consult a Doctor →
        </Link>
      </section>
    </div>
  );
}
