import type { Metadata } from 'next';
import Link from 'next/link';
import { AiAssistantChat } from '@/components/ai/AiAssistantChat';

export const metadata: Metadata = {
  title: 'AI Health Assistant | MediConnect Triage & Guidance',
  description:
    'Safety-first AI health literacy and pre-consultation symptom triage assistant with emergency red-flag detection and specialist routing.',
};

export default function AiAssistantPage() {
  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)', maxWidth: '1040px' }}>
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <span className="section-eyebrow">Safety-First Clinical Triage</span>
        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
          MediConnect AI Health Assistant
        </h1>
        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', maxWidth: '720px' }}>
          Explore symptoms, prepare thoughtful questions before your appointment, and get matched with verified medical specialists.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2.2fr) minmax(260px, 1fr)', gap: 'var(--space-6)', alignItems: 'start' }}>
        <AiAssistantChat />

        {/* Safety Guardrails Sidebar */}
        <aside className="card" aria-label="AI Safety Principles">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
            Clinical Guardrails
          </h2>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-5)' }}>
            <li>
              <strong>No Definitive Diagnoses:</strong> Provides structured triage considerations and questions for your clinician, never a diagnosis.
            </li>
            <li>
              <strong>No Prescriptions or Dosages:</strong> Never prescribes medications or advises altering prescribed treatments.
            </li>
            <li>
              <strong>Emergency Red-Flag Detection:</strong> Automatically flags cardiac, stroke, airway, bleeding, or crisis indicators with immediate emergency instructions.
            </li>
            <li>
              <strong>Privacy Protection:</strong> Personal identifiers (emails, phone numbers, IDs) are stripped prior to external model processing.
            </li>
          </ul>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <Link href="/doctors" className="btn btn-primary btn-sm">
              Browse Verified Doctors
            </Link>
            <Link href="/diseases" className="btn btn-outline btn-sm">
              Disease Encyclopedia
            </Link>
            <Link href="/medicines" className="btn btn-secondary btn-sm">
              Medicine Reference
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
