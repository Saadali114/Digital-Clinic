'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/apiClient';
import type { UserSummary } from '@/types';
import { SectionHeading } from '@/components/ui/SectionHeading';

const POPULAR_SPECIALTIES = [
  {
    name: 'General Medicine',
    description: 'Primary care, preventative wellness, and general health diagnostics.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    name: 'Cardiology',
    description: 'Heart health, cardiovascular assessments, and blood pressure monitoring.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    ),
  },
  {
    name: 'Dermatology',
    description: 'Skin health, dermatological evaluations, and treatment therapies.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="m4.93 4.93 4.24 4.24" />
        <path d="m14.83 9.17 4.24-4.24" />
        <path d="m14.83 14.83 4.24 4.24" />
        <path d="m9.17 14.83-4.24 4.24" />
      </svg>
    ),
  },
  {
    name: 'Pediatrics',
    description: 'Compassionate pediatric healthcare, child wellness, and developmental care.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5Z" />
        <path d="M7 16a5 5 0 0 0 10 0" />
      </svg>
    ),
  },
  {
    name: 'Neurology',
    description: 'Brain, spinal nerve diagnostics, and neuromuscular disorders.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z" />
        <circle cx="12" cy="9" r="2.5" />
      </svg>
    ),
  },
  {
    name: 'Orthopedics',
    description: 'Bones, joints, musculoskeletal recovery, and mobility restoration.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 3v18" />
        <path d="M18 3v18" />
        <path d="M6 12h12" />
      </svg>
    ),
  },
];

export default function HomePage() {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [backendHealth, setBackendHealth] = useState<{
    status: string;
    services?: { api: string; database: string };
  } | null>(null);
  const [isHealthLoading, setIsHealthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Check backend health
    apiClient
      .health()
      .then((data) => {
        if (mounted) {
          setBackendHealth(data);
        }
      })
      .catch(() => {
        if (mounted) {
          setBackendHealth({ status: 'unreachable' });
        }
      })
      .finally(() => {
        if (mounted) {
          setIsHealthLoading(false);
        }
      });

    // Check current session
    apiClient.auth
      .me()
      .then((data) => {
        if (mounted && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div className="animate-slide-up">
              <div className="hero-badge">
                <span className="hero-badge-dot" />
                <span>Verified Healthcare Network & Digital Clinic</span>
              </div>
              <h1 className="hero-title">
                Find Certified Doctors & Access <span className="hero-title-accent">Trusted Healthcare</span>
              </h1>
              <p className="hero-description">
                Explore credentialed healthcare specialists, transparent consultation fees, and role-secured clinical portals designed for verified medical care.
              </p>
              <div className="hero-actions">
                <Link href="/doctors" className="btn btn-primary" style={{ padding: 'var(--space-3) var(--space-6)', fontSize: 'var(--font-size-base)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  Find a Doctor
                </Link>
                {user ? (
                  <Link
                    href={user.role === 'PATIENT' ? '/patient' : user.role === 'DOCTOR' ? '/doctor' : '/admin'}
                    className="btn btn-secondary"
                    style={{ padding: 'var(--space-3) var(--space-6)', fontSize: 'var(--font-size-base)' }}
                  >
                    Go to {user.role === 'PATIENT' ? 'Patient Portal' : user.role === 'DOCTOR' ? 'Doctor Workspace' : 'Console'}
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="btn btn-secondary"
                    style={{ padding: 'var(--space-3) var(--space-6)', fontSize: 'var(--font-size-base)' }}
                  >
                    Get Started
                  </Link>
                )}
              </div>

              <div className="hero-stats">
                <div className="hero-stat-item">
                  <span className="hero-stat-value">100%</span>
                  <span className="hero-stat-label">Verified Specialists</span>
                </div>
                <div className="hero-stat-item">
                  <span className="hero-stat-value">RBAC</span>
                  <span className="hero-stat-label">Patient Data Isolation</span>
                </div>
                <div className="hero-stat-item">
                  <span className="hero-stat-value">
                    {isHealthLoading
                      ? 'Checking...'
                      : backendHealth?.status === 'ok'
                      ? 'Live'
                      : 'Degraded'}
                  </span>
                  <span className="hero-stat-label">Backend Status</span>
                </div>
              </div>
            </div>

            {/* Visual element */}
            <div className="hero-visual-card animate-fade-in">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)', paddingBottom: 'var(--space-3)', borderBottom: '1px solid var(--color-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                  <strong style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-primary)' }}>Live Clinical Platform</strong>
                </div>
                <span className="badge badge-doctor" style={{ fontSize: '0.7rem' }}>
                  PostgreSQL Active
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-dark)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                      Credentialed Doctor Network
                    </div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      Medical license and board certification verification
                    </div>
                  </div>
                </div>

                <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-secondary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-secondary)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                      Encrypted Session Tokens
                    </div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      Jose HS256 JWT cookies with HTTP-only security
                    </div>
                  </div>
                </div>

                <div style={{ padding: 'var(--space-3)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-emerald-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-emerald-dark)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                      Strict Resource Ownership
                    </div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                      Zero unauthorized cross-patient data access
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Specialty Discovery Section */}
      <section className="section" id="specialties">
        <div className="container">
          <SectionHeading
            eyebrow="Clinical Specialties"
            title="Browse by Area of Care"
            subtitle="Explore licensed practitioners across primary medical disciplines."
          />

          <div className="specialty-grid">
            {POPULAR_SPECIALTIES.map((spec) => (
              <Link
                key={spec.name}
                href={`/doctors?specialty=${encodeURIComponent(spec.name)}`}
                className="specialty-card"
              >
                <div className="specialty-icon">{spec.icon}</div>
                <div className="specialty-name">{spec.name}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How It Works Section */}
      <section className="section section-alt" id="how-it-works">
        <div className="container">
          <SectionHeading
            eyebrow="Platform Workflow"
            title="How MediConnect Operates"
            subtitle="Transparent healthcare discovery built on verified data and role-governed access."
          />

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
                Discover Specialists
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
                Filter doctors by clinical specialization, consultation fee, and years of medical experience directly from our verified database.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">2</div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
                Inspect Verified Credentials
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
                Review institutional qualifications, medical license statuses, and practitioner profiles validated by our administrative team.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">3</div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
                Access Secured Portals
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)' }}>
                Log in to dedicated Patient or Doctor workspaces protected by HTTP-only session cookies and strict role-based authorization.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Platform Healthcare Features */}
      <section className="section" id="features">
        <div className="container">
          <SectionHeading
            eyebrow="Core Architecture"
            title="Engineered for Clinical Privacy & Speed"
            subtitle="Every component is built with strict privacy controls and modern full-stack performance."
          />

          <div className="feature-grid">
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <h3 className="feature-title">Verified Practitioner Screening</h3>
              <p className="feature-description">
                Only doctors with approved medical credentials appear in the public discovery directory. Unverified accounts remain excluded.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <h3 className="feature-title">Transparent Consultation Fees</h3>
              <p className="feature-description">
                Practitioners set transparent consultation fees stored directly in PostgreSQL with no hidden charges or unexpected rates.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                  <line x1="12" y1="22.08" x2="12" y2="12" />
                </svg>
              </div>
              <h3 className="feature-title">Decoupled REST API Backend</h3>
              <p className="feature-description">
                Dedicated Express server with Helmet security headers, rate limiting, and CORS protections completely separated from frontend rendering.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper secondary">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3 className="feature-title">Role-Based Access Governance</h3>
              <p className="feature-description">
                Server-side ownership assertions guarantee that patients, doctors, and administrators can only access resources matching their explicit permissions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Trust and Safety Section */}
      <section className="section section-alt">
        <div className="container">
          <div
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-2xl)',
              padding: 'var(--space-8)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div style={{ maxWidth: '720px', margin: '0 auto', textAlign: 'center' }}>
              <span className="section-eyebrow">Trust & Privacy Commitment</span>
              <h2 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-3)' }}>
                Medical Credential Integrity
              </h2>
              <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-6)' }}>
                We believe that digital clinic platforms must prioritize patient safety over unvetted scale. All practitioners must register with a designated medical specialization and submit credentials for review before being listed publicly.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--color-success)' }}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>No Unverified Doctor Listings</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--color-success)' }}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>Zero Password or Credential Leakage</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--color-success)' }}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-medium)' }}>PostgreSQL Session Storage</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Call to Action */}
      <section className="section" style={{ textAlign: 'center', padding: 'var(--space-16) 0' }}>
        <div className="container-narrow">
          <h2 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-3)' }}>
            Ready to Explore Verified Specialists?
          </h2>
          <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)', lineHeight: 'var(--line-height-relaxed)' }}>
            Start by searching our practitioner directory or create an account to prepare for upcoming appointment and telemedicine features.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <Link href="/doctors" className="btn btn-primary" style={{ padding: 'var(--space-3) var(--space-6)' }}>
              Browse Doctor Directory
            </Link>
            <Link href="/register" className="btn btn-secondary" style={{ padding: 'var(--space-3) var(--space-6)' }}>
              Register as Patient
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
