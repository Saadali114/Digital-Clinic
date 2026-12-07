'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import type { AppointmentRecord, UserSummary } from '@/types';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingState } from '@/components/ui/LoadingState';
import { DoctorScheduleManager } from '@/components/schedule/DoctorScheduleManager';

export default function DoctorWorkspacePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [isLoadingAppts, setIsLoadingAppts] = useState(true);
  const [apptMessage, setApptMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);
  const [isUpdatingId, setIsUpdatingId] = useState<string | null>(null);

  const loadAppointments = useCallback(async (selectedScope: 'upcoming' | 'past' | 'all') => {
    setIsLoadingAppts(true);
    try {
      const res = await apiClient.appointments.list({ scope: selectedScope, limit: 25 });
      setAppointments(res.data || []);
    } catch (err) {
      setApptMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load consultation agenda.',
      });
    } finally {
      setIsLoadingAppts(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    apiClient.auth
      .me()
      .then((data) => {
        if (!mounted) return;
        if (!data.user) {
          router.push('/login?callbackUrl=/doctor');
          return;
        }

        if (
          data.user.role !== 'DOCTOR' &&
          data.user.role !== 'ADMIN' &&
          data.user.role !== 'SUPER_ADMIN'
        ) {
          router.push('/unauthorized');
          return;
        }

        setUser(data.user);
      })
      .catch(() => {
        if (mounted) {
          router.push('/login?callbackUrl=/doctor');
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (user) {
      loadAppointments(scope);
    }
  }, [user, scope, loadAppointments]);

  const handleStatusUpdate = async (
    id: string,
    status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'
  ) => {
    setIsUpdatingId(id);
    setApptMessage(null);
    try {
      await apiClient.appointments.updateStatus(id, {
        status,
        ...(status === 'CANCELLED' ? { cancelReason: 'Cancelled by practitioner' } : {}),
      });
      setApptMessage({ type: 'success', text: `Appointment marked as ${status}.` });
      await loadAppointments(scope);
    } catch (err) {
      setApptMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to update appointment status.',
      });
    } finally {
      setIsUpdatingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) 0' }}>
        <LoadingState message="Loading authenticated clinical workspace..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const doctorProfile = user.doctorProfile;
  const isVerified = doctorProfile?.verificationStatus === 'VERIFIED';

  const navItems = [
    {
      label: 'Clinical Workspace',
      href: '/doctor',
      active: true,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7"></rect>
          <rect x="14" y="3" width="7" height="7"></rect>
          <rect x="14" y="14" width="7" height="7"></rect>
          <rect x="3" y="14" width="7" height="7"></rect>
        </svg>
      ),
    },
    {
      label: 'Public Directory',
      href: '/doctors',
      active: false,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      ),
    },
    {
      label: 'Platform Home',
      href: '/',
      active: false,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
      ),
    },
  ];

  const formatUtcDateTime = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      hour12: true,
    }) + ' UTC';

  return (
    <DashboardLayout
      user={user}
      title="Doctor Clinical Workspace"
      subtitle={`Welcome, Dr. ${user.name}. Manage your schedule, patient appointments, and verification status.`}
      navItems={navItems}
    >
      {/* Verification Notice Banner */}
      {!isVerified ? (
        <div className="alert alert-info" style={{ marginBottom: 'var(--space-6)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <div>
            <strong>Verification In Progress:</strong> Your account is currently under administrative credential review. You can configure your availability schedule now; once verified, your profile and slots will automatically appear in the public directory.
          </div>
        </div>
      ) : (
        <div className="alert alert-success" style={{ marginBottom: 'var(--space-6)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <div>
            <strong>Practitioner Verified:</strong> Your profile is approved and live in the public directory.{' '}
            {doctorProfile?.id && (
              <Link href={`/doctors/${doctorProfile.id}`} style={{ textDecoration: 'underline', fontWeight: 'bold' }}>
                View your live public profile →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-value" style={{ color: isVerified ? 'var(--color-success-text)' : 'var(--color-warning-text)' }}>
            {doctorProfile?.verificationStatus || 'PENDING'}
          </div>
          <div className="stat-card-label">Verification Status</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-secondary)' }}>
            {doctorProfile?.specialization || 'General Practice'}
          </div>
          <div className="stat-card-label">Clinical Specialty</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-primary-dark)' }}>
            {appointments.filter((a) => a.status === 'REQUESTED').length}
          </div>
          <div className="stat-card-label">Pending Requests</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-primary)' }}>
            ${doctorProfile?.consultationFee ? Number(doctorProfile.consultationFee).toFixed(2) : '0.00'}
          </div>
          <div className="stat-card-label">Consultation Fee</div>
        </div>
      </div>

      {/* Patient Agenda & Appointment Requests (Phase 3) */}
      <section className="card" style={{ marginBottom: 'var(--space-8)' }} aria-labelledby="doctor-agenda-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <h2 id="doctor-agenda-heading" style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
            Patient Agenda & Booking Requests
          </h2>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {(['upcoming', 'past', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setScope(tab)}
                className={`btn btn-sm ${scope === tab ? 'btn-primary' : 'btn-secondary'}`}
                style={{ textTransform: 'capitalize' }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {apptMessage && (
          <div className={`alert alert-${apptMessage.type}`}>
            <span>{apptMessage.text}</span>
          </div>
        )}

        {isLoadingAppts ? (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            Loading patient appointments...
          </p>
        ) : appointments.length === 0 ? (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', textAlign: 'center', padding: 'var(--space-6) 0' }}>
            No appointments found in this view.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {appointments.map((appt) => {
              const busy = isUpdatingId === appt.id;
              return (
                <div
                  key={appt.id}
                  style={{
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 'var(--space-4)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <strong style={{ fontSize: 'var(--font-size-base)' }}>
                        {appt.patient.name}
                      </strong>
                      <StatusBadge type="appointment" value={appt.status} />
                      <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                        {appt.consultationType}
                      </span>
                    </div>
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-primary)' }}>
                      {formatUtcDateTime(appt.startTime)}
                    </div>
                    {appt.reason && (
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                        Intake Reason: {appt.reason}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                    {appt.status === 'REQUESTED' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusUpdate(appt.id, 'CONFIRMED')}
                          className="btn btn-primary btn-sm"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusUpdate(appt.id, 'CANCELLED')}
                          className="btn btn-danger btn-sm"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {(appt.status === 'CONFIRMED' || appt.status === 'IN_PROGRESS') && (
                      <>
                        {appt.consultationType === 'VIDEO' && (
                          <Link href={`/consultations/${appt.id}`} className="btn btn-primary btn-sm">
                            Open Video Room
                          </Link>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusUpdate(appt.id, 'COMPLETED')}
                          className="btn btn-outline btn-sm"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusUpdate(appt.id, 'NO_SHOW')}
                          className="btn btn-secondary btn-sm"
                        >
                          No-Show
                        </button>
                        {appt.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleStatusUpdate(appt.id, 'CANCELLED')}
                            className="btn btn-danger btn-sm"
                          >
                            Cancel
                          </button>
                        )}
                      </>
                    )}
                    {appt.consultationType === 'VIDEO' && appt.status === 'COMPLETED' && (
                      <Link href={`/consultations/${appt.id}`} className="btn btn-outline btn-sm">
                        View Notes & Summary
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Doctor Schedule & Availability Manager (Phase 3) */}
      {user.role === 'DOCTOR' && (
        <section style={{ marginBottom: 'var(--space-8)' }} aria-label="Availability Management">
          <DoctorScheduleManager />
        </section>
      )}

      {/* Telehealth & Clinical Consultation Guide */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
          <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
            Online Video Consultations Enabled
          </h3>
          <span className="badge badge-patient" style={{ fontSize: '0.7rem' }}>
            WebRTC Live
          </span>
        </div>
        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', lineHeight: 'var(--line-height-normal)' }}>
          Confirm any VIDEO appointment in your agenda above, then click &ldquo;Open Video Room&rdquo; to enter the pre-call device check, start the WebRTC consultation, chat in real time, and record patient clinical summaries.
        </p>
      </div>
    </DashboardLayout>
  );
}
