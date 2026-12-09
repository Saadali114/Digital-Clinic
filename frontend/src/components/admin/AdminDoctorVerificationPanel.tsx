'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/apiClient';
import type { AdminDoctorRecord } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function AdminDoctorVerificationPanel({ onUpdated }: { onUpdated?: () => void }) {
  const [doctors, setDoctors] = useState<AdminDoctorRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED'>('ALL');
  const [search, setSearch] = useState('');
  const [notesByDoctor, setNotesByDoctor] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  const loadDoctors = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.admin.doctors({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setDoctors(res.data || []);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load doctor verification queue.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const handleVerify = async (
    doctorProfileId: string,
    verificationStatus: 'VERIFIED' | 'REJECTED' | 'PENDING'
  ) => {
    setBusyId(doctorProfileId);
    setMessage(null);
    try {
      const notes = notesByDoctor[doctorProfileId]?.trim() || null;
      await apiClient.admin.verifyDoctor(doctorProfileId, {
        verificationStatus,
        verificationNotes: notes,
      });
      setMessage({
        type: 'success',
        text: `Practitioner status updated to ${verificationStatus}.`,
      });
      await loadDoctors();
      onUpdated?.();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to update verification status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)' }}>
            Doctor Credential &amp; License Verification
          </h2>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
            Review practitioner credentials and approve or reject public directory listing.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          {(['ALL', 'PENDING', 'VERIFIED', 'REJECTED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`btn btn-sm ${statusFilter === status ? 'btn-primary' : 'btn-secondary'}`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by doctor name, email, or specialty..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search doctors for verification"
        />
        <button type="button" onClick={loadDoctors} className="btn btn-secondary">
          Refresh
        </button>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          <span>{message.text}</span>
        </div>
      )}

      {isLoading ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
          Loading doctor profiles...
        </p>
      ) : doctors.length === 0 ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', textAlign: 'center', padding: 'var(--space-6) 0' }}>
          No doctors found matching this filter.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {doctors.map((doc) => {
            const busy = busyId === doc.id;
            return (
              <div
                key={doc.id}
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 'var(--font-size-base)' }}>Dr. {doc.user.name}</strong>
                      <StatusBadge type="verification" value={doc.verificationStatus} />
                    </div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                      {doc.specialization} • {doc.user.email} • {doc.yearsOfExperience} yrs exp • ${doc.consultationFee.toFixed(2)}
                    </div>
                    {doc.qualifications.length > 0 && (
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                        Qualifications: {doc.qualifications.join(', ')}
                      </div>
                    )}
                    {doc.credentials.length > 0 && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                        {doc.credentials.map((c) => (
                          <span key={c.id} className="badge badge-secondary" style={{ fontSize: '0.68rem' }}>
                            {c.credentialType}: {c.verificationStatus}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: '1 1 240px' }}
                    placeholder={doc.verificationNotes || 'Optional verification review notes...'}
                    value={notesByDoctor[doc.id] ?? ''}
                    onChange={(e) =>
                      setNotesByDoctor((prev) => ({ ...prev, [doc.id]: e.target.value }))
                    }
                    aria-label={`Verification notes for Dr. ${doc.user.name}`}
                  />
                  <button
                    type="button"
                    disabled={busy || doc.verificationStatus === 'VERIFIED'}
                    onClick={() => handleVerify(doc.id, 'VERIFIED')}
                    className="btn btn-primary btn-sm"
                  >
                    Approve &amp; Verify
                  </button>
                  <button
                    type="button"
                    disabled={busy || doc.verificationStatus === 'REJECTED'}
                    onClick={() => handleVerify(doc.id, 'REJECTED')}
                    className="btn btn-danger btn-sm"
                  >
                    Reject
                  </button>
                  {doc.verificationStatus !== 'PENDING' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleVerify(doc.id, 'PENDING')}
                      className="btn btn-secondary btn-sm"
                    >
                      Set Pending
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
