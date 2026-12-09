'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import type { AppointmentRecord, MedicalRecordSummary, TimeSlot, UserSummary } from '@/types';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function PatientDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecordSummary[]>([]);
  const [isLoadingAppts, setIsLoadingAppts] = useState(true);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [selectedNewSlot, setSelectedNewSlot] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  const loadAppointments = useCallback(async (selectedScope: 'upcoming' | 'past' | 'all') => {
    setIsLoadingAppts(true);
    try {
      const res = await apiClient.appointments.list({ scope: selectedScope, limit: 25 });
      setAppointments(res.data || []);
    } catch (err) {
      setActionMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load appointments.',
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
          router.push('/login?callbackUrl=/patient');
          return;
        }

        if (
          data.user.role !== 'PATIENT' &&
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
          router.push('/login?callbackUrl=/patient');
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

  useEffect(() => {
    if (user) {
      apiClient.consultations
        .history()
        .then((res) => setMedicalRecords(res.records || []))
        .catch(() => {});
    }
  }, [user]);

  const handleCancelAppointment = async (apptId: string) => {
    setIsSubmittingAction(true);
    setActionMessage(null);
    try {
      await apiClient.appointments.updateStatus(apptId, {
        status: 'CANCELLED',
        cancelReason: 'Cancelled by patient via portal',
      });
      setActionMessage({ type: 'success', text: 'Appointment cancelled successfully.' });
      await loadAppointments(scope);
    } catch (err) {
      setActionMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to cancel appointment.',
      });
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const openReschedulePicker = async (appt: AppointmentRecord) => {
    setRescheduleTarget(appt);
    setSelectedNewSlot('');
    setIsLoadingSlots(true);
    setActionMessage(null);
    try {
      const res = await apiClient.doctors.slots(appt.doctorProfileId, { days: 7 });
      setAvailableSlots((res.slots || []).filter((s) => s.available));
    } catch (err) {
      setActionMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to load open slots for rescheduling.',
      });
      setRescheduleTarget(null);
    } finally {
      setIsLoadingSlots(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !selectedNewSlot) return;

    setIsSubmittingAction(true);
    setActionMessage(null);
    try {
      await apiClient.appointments.reschedule(rescheduleTarget.id, selectedNewSlot);
      setActionMessage({
        type: 'success',
        text: 'Appointment rescheduled. Awaiting doctor confirmation.',
      });
      setRescheduleTarget(null);
      setSelectedNewSlot('');
      await loadAppointments(scope);
    } catch (err) {
      setActionMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to reschedule appointment.',
      });
    } finally {
      setIsSubmittingAction(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) 0' }}>
        <LoadingState message="Loading authenticated patient portal..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const navItems = [
    {
      label: 'Patient Overview',
      href: '/patient',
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
      label: 'Find Specialists',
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
      label: 'AI Health Assistant',
      href: '/ai-assistant',
      active: false,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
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
      title="Patient Portal"
      subtitle={`Welcome, ${user.name}. Manage your consultations and explore verified practitioners.`}
      navItems={navItems}
    >
      {/* Metrics Row */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-primary-dark)' }}>
            {user.status}
          </div>
          <div className="stat-card-label">Account Status</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-secondary)' }}>
            {user.patientProfile?.bloodGroup || 'Not Set'}
          </div>
          <div className="stat-card-label">Blood Group</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-primary)' }}>
            {user.patientProfile?.allergies?.length || 0}
          </div>
          <div className="stat-card-label">Documented Allergies</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-value" style={{ color: 'var(--color-emerald)' }}>
            {appointments.filter((a) => a.status === 'CONFIRMED' || a.status === 'REQUESTED').length}
          </div>
          <div className="stat-card-label">Active Bookings</div>
        </div>
      </div>

      {/* Main Grid: Profile Info & Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)', marginBottom: 'var(--space-8)' }}>
        <div className="card">
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-4)' }}>
            Patient Information
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', fontSize: 'var(--font-size-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--color-border)' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Full Name:</span>
              <strong>{user.name}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--color-border)' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Email Address:</span>
              <span>{user.email}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--color-border)' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Emergency Contact:</span>
              <span>{user.patientProfile?.emergencyContact || 'None provided'}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--color-border)' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Recorded Allergies:</span>
              <span>
                {user.patientProfile?.allergies && user.patientProfile.allergies.length > 0
                  ? user.patientProfile.allergies.join(', ')
                  : 'None listed'}
              </span>
            </div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
              Book a New Consultation
            </h2>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-4)' }}>
              Browse verified specialists across Cardiology, Pediatrics, General Medicine, and Dermatology and reserve an open time slot.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Link href="/doctors" className="btn btn-primary btn-sm">
              Explore Doctors & Book
            </Link>
            <Link href="/ai-assistant" className="btn btn-outline btn-sm">
              AI Symptom Triage
            </Link>
            <Link href="/#how-it-works" className="btn btn-secondary btn-sm">
              How It Works
            </Link>
          </div>
        </div>
      </div>

      {/* Scheduled Consultations Section (Phase 3) */}
      <section className="card" style={{ marginBottom: 'var(--space-8)' }} aria-labelledby="patient-appts-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <h2 id="patient-appts-heading" style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
            My Consultations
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

        {actionMessage && (
          <div className={`alert alert-${actionMessage.type}`}>
            <span>{actionMessage.text}</span>
          </div>
        )}

        {rescheduleTarget && (
          <form
            onSubmit={handleConfirmReschedule}
            style={{
              padding: 'var(--space-4)',
              marginBottom: 'var(--space-5)',
              backgroundColor: 'var(--color-surface-subtle)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <strong style={{ fontSize: 'var(--font-size-sm)' }}>
                Reschedule with Dr. {rescheduleTarget.doctor.name}
              </strong>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="btn btn-outline btn-sm"
              >
                Close
              </button>
            </div>

            {isLoadingSlots ? (
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                Loading open slots...
              </p>
            ) : availableSlots.length === 0 ? (
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                No open slots found in the next 7 days.
              </p>
            ) : (
              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  className="form-select"
                  style={{ maxWidth: '320px' }}
                  value={selectedNewSlot}
                  onChange={(e) => setSelectedNewSlot(e.target.value)}
                  required
                >
                  <option value="">Select new time slot...</option>
                  {availableSlots.map((slot) => (
                    <option key={slot.startTime} value={slot.startTime}>
                      {formatUtcDateTime(slot.startTime)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={isSubmittingAction || !selectedNewSlot}
                  className="btn btn-primary btn-sm"
                >
                  {isSubmittingAction ? 'Saving...' : 'Confirm New Time'}
                </button>
              </div>
            )}
          </form>
        )}

        {isLoadingAppts ? (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            Loading consultations...
          </p>
        ) : appointments.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)', color: 'var(--color-text-muted)' }}>
            <p style={{ fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-3)' }}>
              No appointments found in this view.
            </p>
            <Link href="/doctors" className="btn btn-outline btn-sm">
              Find a Doctor
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {appointments.map((appt) => {
              const canModify = appt.status === 'REQUESTED' || appt.status === 'CONFIRMED';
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
                        Dr. {appt.doctor.name}
                      </strong>
                      <StatusBadge type="appointment" value={appt.status} />
                      <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>
                        {appt.consultationType}
                      </span>
                    </div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-secondary)', fontWeight: 600, marginBottom: '4px' }}>
                      {appt.doctor.specialization} • ${appt.doctor.consultationFee.toFixed(2)}
                    </div>
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-primary)' }}>
                      {formatUtcDateTime(appt.startTime)}
                    </div>
                    {appt.reason && (
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                        Reason: {appt.reason}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                    {appt.consultationType === 'VIDEO' &&
                      (appt.status === 'CONFIRMED' || appt.status === 'IN_PROGRESS') && (
                        <Link href={`/consultations/${appt.id}`} className="btn btn-primary btn-sm">
                          Join Video Room
                        </Link>
                      )}
                    {appt.consultationType === 'VIDEO' && appt.status === 'COMPLETED' && (
                      <Link href={`/consultations/${appt.id}`} className="btn btn-outline btn-sm">
                        View Summary
                      </Link>
                    )}
                    <Link href={`/doctors/${appt.doctorProfileId}`} className="btn btn-secondary btn-sm">
                      Doctor Profile
                    </Link>
                    {canModify && (
                      <>
                        <button
                          type="button"
                          disabled={isSubmittingAction}
                          onClick={() => openReschedulePicker(appt)}
                          className="btn btn-outline btn-sm"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          disabled={isSubmittingAction}
                          onClick={() => handleCancelAppointment(appt.id)}
                          className="btn btn-danger btn-sm"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Medical Record History — Consultation Summaries (Phase 4) */}
      <section className="card" aria-labelledby="medical-history-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <div>
            <h2 id="medical-history-heading" style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
              Medical Record History & Consultation Summaries
            </h2>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Verified post-consultation diagnosis summaries and care recommendations from your doctors.
            </p>
          </div>
          <span className="badge badge-doctor">Encrypted Records</span>
        </div>

        {medicalRecords.length === 0 ? (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', padding: 'var(--space-4) 0' }}>
            No completed consultation summaries yet. Once you finish an online consultation, your doctor&apos;s summary will appear here.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {medicalRecords.map((rec) => (
              <article
                key={rec.id}
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  border: '1px solid var(--color-border)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                  <div>
                    <strong>Dr. {rec.doctorName}</strong>{' '}
                    <span style={{ color: 'var(--color-secondary)', fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>
                      ({rec.specialization})
                    </span>
                  </div>
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    {new Date(rec.consultationDate).toLocaleDateString()}
                  </span>
                </div>
                {rec.diagnosisSummary && (
                  <p style={{ margin: '0 0 6px 0', color: 'var(--color-text-primary)' }}>
                    <strong>Summary:</strong> {rec.diagnosisSummary}
                  </p>
                )}
                {rec.recommendations && (
                  <p style={{ margin: '0 0 6px 0', color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-xs)' }}>
                    <strong>Recommendations:</strong> {rec.recommendations}
                  </p>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    {rec.followUpDate
                      ? `Follow-up: ${new Date(rec.followUpDate).toLocaleDateString()}`
                      : 'No follow-up date specified'}
                  </span>
                  <Link href={`/consultations/${rec.appointmentId}`} className="btn btn-outline btn-sm">
                    Open Full Summary
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
