'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/apiClient';
import type { PublicDoctorDetail } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState } from '@/components/ui/LoadingState';
import { BookingPanel } from '@/components/doctors/BookingPanel';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function DoctorProfilePage({ params }: PageProps) {
  const { id } = use(params);
  const [doctor, setDoctor] = useState<PublicDoctorDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDoctor = () => {
    setIsLoading(true);
    setError(null);

    apiClient.doctors
      .getById(id)
      .then((res) => {
        setDoctor(res.doctor);
      })
      .catch((err) => {
        setError(err.message || 'Unable to load doctor profile.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchDoctor();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (isLoading) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) var(--space-4)' }}>
        <LoadingState message="Loading doctor profile and verified credentials..." />
      </div>
    );
  }

  if (error || !doctor) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) var(--space-4)' }}>
        <div className="card" style={{ maxWidth: '580px', margin: '0 auto', textAlign: 'center', padding: 'var(--space-8)' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-surface-subtle)',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto var(--space-4) auto',
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
            Doctor Profile Unavailable
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
            {error || 'This doctor profile is either not found or is currently not listed in the public directory.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)' }}>
            <button onClick={fetchDoctor} className="btn btn-secondary btn-sm">
              Try Again
            </button>
            <Link href="/doctors" className="btn btn-primary btn-sm">
              Back to Directory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initials = doctor.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)' }}>
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" style={{ marginBottom: 'var(--space-6)', fontSize: 'var(--font-size-sm)' }}>
        <Link href="/doctors" style={{ color: 'var(--color-text-muted)' }}>
          ← Back to Doctor Directory
        </Link>
      </nav>

      {/* Main Profile Header Card */}
      <div
        className="card"
        style={{
          padding: 'var(--space-8)',
          marginBottom: 'var(--space-8)',
          display: 'grid',
          gridTemplateColumns: 'auto 1fr auto',
          gap: 'var(--space-6)',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '88px',
            height: '88px',
            borderRadius: 'var(--radius-full)',
            background: 'linear-gradient(135deg, var(--color-primary-light) 0%, var(--color-secondary-light) 100%)',
            color: 'var(--color-primary-dark)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--font-size-2xl)',
            fontWeight: 'var(--font-weight-bold)',
          }}
          aria-hidden="true"
        >
          {initials || 'DR'}
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
            <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
              {doctor.name}
            </h1>
            <StatusBadge type="verification" value={doctor.verificationStatus} />
          </div>

          <div style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-secondary)', fontWeight: 'var(--font-weight-semibold)', marginBottom: 'var(--space-3)' }}>
            {doctor.specialization}
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            <span>
              <strong>{doctor.yearsOfExperience}</strong> {doctor.yearsOfExperience === 1 ? 'Year' : 'Years'} of Clinical Experience
            </span>
            <span>•</span>
            <span>
              Member since {new Date(doctor.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short' })}
            </span>
          </div>
        </div>

        {/* Fee & Action Card */}
        <div
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            padding: 'var(--space-6)',
            borderRadius: 'var(--radius-xl)',
            border: '1px solid var(--color-border)',
            textAlign: 'center',
            minWidth: '200px',
          }}
        >
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
            Consultation Fee
          </div>
          <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-primary-dark)', marginBottom: 'var(--space-3)' }}>
            ${doctor.consultationFee.toFixed(2)}
          </div>
          <a href="#booking-heading" className="btn btn-primary btn-sm">
            Book Consultation
          </a>
        </div>
      </div>

      {/* Two Column Profile Details */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
        {/* Qualifications & Background */}
        <div className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-4)' }}>
            Medical Qualifications & Degrees
          </h2>

          {doctor.qualifications && doctor.qualifications.length > 0 ? (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {doctor.qualifications.map((qual, idx) => (
                <li
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    padding: 'var(--space-3)',
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    fontSize: 'var(--font-size-sm)',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--color-secondary)' }}>
                    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                    <path d="M6 12v5c3 3 9 3 12 0v-5" />
                  </svg>
                  <strong>{qual}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
              No individual degrees specified. Practitioner specialization verified.
            </p>
          )}
        </div>

        {/* Verified Credentials Checklist */}
        <div className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-4)' }}>
            Administrative Verification Record
          </h2>

          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-4)', lineHeight: 'var(--line-height-relaxed)' }}>
            In accordance with patient safety protocols, all practitioners undergo manual license screening before being listed on MediConnect. Raw medical documents are held privately.
          </p>

          {doctor.verifiedCredentials && doctor.verifiedCredentials.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {doctor.verifiedCredentials.map((cred) => (
                <div
                  key={cred.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 'var(--space-3)',
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    fontSize: 'var(--font-size-sm)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--color-success)' }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>{cred.credentialType.replace('_', ' ')}</span>
                  </div>

                  <span className="badge badge-doctor" style={{ fontSize: '0.7rem' }}>
                    Verified {cred.verifiedAt ? new Date(cred.verifiedAt).toLocaleDateString() : 'Approved'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                padding: 'var(--space-3)',
                backgroundColor: 'var(--color-success-bg)',
                borderRadius: 'var(--radius-lg)',
                color: 'var(--color-success-text)',
                fontSize: 'var(--font-size-sm)',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Practitioner medical license verified by platform administrators.</span>
            </div>
          )}
        </div>
      </div>

      {/* Phase 3 Interactive Booking Panel */}
      <BookingPanel
        doctorProfileId={doctor.id}
        doctorName={doctor.name}
        consultationFee={doctor.consultationFee}
      />
    </div>
  );
}
