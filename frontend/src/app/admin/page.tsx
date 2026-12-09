'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import type { AdminOverviewMetrics, UserSummary } from '@/types';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { LoadingState } from '@/components/ui/LoadingState';
import { AdminDoctorVerificationPanel } from '@/components/admin/AdminDoctorVerificationPanel';
import { AdminLibraryCmsPanel } from '@/components/admin/AdminLibraryCmsPanel';
import { AdminAuditLogsPanel } from '@/components/admin/AdminAuditLogsPanel';

type AdminSection = 'overview' | 'doctors' | 'library' | 'audit';

export default function AdminConsolePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [overview, setOverview] = useState<AdminOverviewMetrics | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiClient.admin.overview();
      setOverview(res.overview);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    apiClient.auth
      .me()
      .then((data) => {
        if (!mounted) return;
        if (!data.user) {
          router.push('/login?callbackUrl=/admin');
          return;
        }

        if (data.user.role !== 'ADMIN' && data.user.role !== 'SUPER_ADMIN') {
          router.push('/unauthorized');
          return;
        }

        setUser(data.user);
      })
      .catch(() => {
        if (mounted) {
          router.push('/login?callbackUrl=/admin');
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
      loadOverview();
    }
  }, [user, loadOverview]);

  if (isLoading) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) 0' }}>
        <LoadingState message="Verifying administrative permissions..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const navItems = [
    {
      label: 'Operations Overview',
      href: '/admin',
      active: activeSection === 'overview',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      label: 'Platform Home',
      href: '/',
      active: false,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      ),
    },
  ];

  return (
    <DashboardLayout
      user={user}
      title="Administrative Console"
      subtitle={`Welcome, ${user.name}. Manage doctor license verification, medical libraries, and PHI audit logs.`}
      navItems={navItems}
    >
      {/* Section Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-6)' }}>
        <button
          type="button"
          onClick={() => setActiveSection('overview')}
          className={`btn btn-sm ${activeSection === 'overview' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('doctors')}
          className={`btn btn-sm ${activeSection === 'doctors' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Doctor Verification {overview ? `(${overview.pendingDoctors} Pending)` : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('library')}
          className={`btn btn-sm ${activeSection === 'library' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Medical Libraries CMS
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('audit')}
          className={`btn btn-sm ${activeSection === 'audit' ? 'btn-primary' : 'btn-secondary'}`}
        >
          PHI Audit Logs
        </button>
      </div>

      {/* Anonymized Metrics Row */}
      {overview && (
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-card-value" style={{ color: 'var(--color-primary-dark)' }}>
              {overview.verifiedDoctors} / {overview.totalDoctors}
            </div>
            <div className="stat-card-label">Verified Doctors</div>
          </div>

          <div className="stat-card">
            <div className="stat-card-value" style={{ color: 'var(--color-warning-text)' }}>
              {overview.pendingDoctors}
            </div>
            <div className="stat-card-label">Pending License Reviews</div>
          </div>

          <div className="stat-card">
            <div className="stat-card-value" style={{ color: 'var(--color-secondary)' }}>
              {overview.publishedDiseases + overview.publishedMedicines}
            </div>
            <div className="stat-card-label">Published Library Articles</div>
          </div>

          <div className="stat-card">
            <div className="stat-card-value" style={{ color: 'var(--color-emerald)' }}>
              {overview.totalAuditLogs}
            </div>
            <div className="stat-card-label">Audit Log Events</div>
          </div>
        </div>
      )}

      {activeSection === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)' }}>
          <div className="card">
            <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
              Anonymized Clinical Operations
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Registered Patients</span>
                <strong>{overview?.totalPatients ?? 0}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Total Appointments</span>
                <strong>{overview?.totalAppointments ?? 0}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Completed Consultations</span>
                <strong>{overview?.completedConsultations ?? 0}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Published Diseases / Medicines</span>
                <strong>{overview?.publishedDiseases ?? 0} / {overview?.publishedMedicines ?? 0}</strong>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-3)' }}>
              Security &amp; Privacy Enforcement
            </h2>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 'var(--line-height-relaxed)', marginBottom: 'var(--space-4)' }}>
              Administrative metrics are strictly anonymized. Private clinical consultation notes and unassigned patient records remain isolated by ownership guards and tracked in the immutable PHI Audit Log.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setActiveSection('doctors')} className="btn btn-primary btn-sm">
                Review Pending Doctors
              </button>
              <button type="button" onClick={() => setActiveSection('audit')} className="btn btn-outline btn-sm">
                Inspect Audit Logs
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'doctors' && (
        <AdminDoctorVerificationPanel onUpdated={loadOverview} />
      )}

      {activeSection === 'library' && (
        <AdminLibraryCmsPanel onUpdated={loadOverview} />
      )}

      {activeSection === 'audit' && <AdminAuditLogsPanel />}
    </DashboardLayout>
  );
}
