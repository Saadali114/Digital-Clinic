'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/apiClient';
import type { AuditLogEntry, PaginationMeta } from '@/types';

export function AdminAuditLogsPanel() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(
    async (page = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiClient.admin.auditLogs({
          action: actionFilter.trim() || undefined,
          resourceType: resourceFilter.trim() || undefined,
          page,
          limit: 20,
        });
        setLogs(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
      } finally {
        setIsLoading(false);
      }
    },
    [actionFilter, resourceFilter]
  );

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)' }}>
            Immutable PHI &amp; Security Audit Log
          </h2>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
            Append-only tracking of authentication, PHI record access, administrative actions, and denied requests.
          </p>
        </div>
        <span className="badge badge-admin">{pagination.total} Events</span>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-4)' }}>
        <select
          className="form-select"
          style={{ maxWidth: '240px' }}
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          aria-label="Filter by resource type"
        >
          <option value="">All Resource Types</option>
          <option value="User">User</option>
          <option value="Appointment">Appointment</option>
          <option value="ConsultationSession">ConsultationSession</option>
          <option value="DoctorProfile">DoctorProfile</option>
          <option value="DiseaseArticle">DiseaseArticle</option>
          <option value="MedicineArticle">MedicineArticle</option>
          <option value="Security">Security</option>
        </select>

        <input
          type="text"
          className="form-input"
          style={{ maxWidth: '260px' }}
          placeholder="Filter by exact action (e.g. ACCESS_DENIED)"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by audit action"
        />

        <button type="button" onClick={() => loadLogs(1)} className="btn btn-secondary btn-sm">
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
          Loading security audit log...
        </p>
      ) : logs.length === 0 ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', textAlign: 'center', padding: 'var(--space-6) 0' }}>
          No audit events recorded for the selected filters.
        </p>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-xs)' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                  <th style={{ padding: '8px' }}>Timestamp</th>
                  <th style={{ padding: '8px' }}>Actor</th>
                  <th style={{ padding: '8px' }}>Action</th>
                  <th style={{ padding: '8px' }}>Resource</th>
                  <th style={{ padding: '8px' }}>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {log.user ? `${log.user.name} (${log.user.role})` : log.userRole || 'Anonymous'}
                    </td>
                    <td style={{ padding: '8px' }}>
                      <span
                        className={`badge ${
                          log.action.includes('FAILED') || log.action === 'ACCESS_DENIED'
                            ? 'badge-danger'
                            : 'badge-doctor'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td style={{ padding: '8px', fontFamily: 'var(--font-family-mono)' }}>
                      {log.resourceType}
                      {log.resourceId ? `:${log.resourceId.slice(0, 8)}...` : ''}
                    </td>
                    <td style={{ padding: '8px', fontFamily: 'var(--font-family-mono)' }}>
                      {log.ipAddress || 'unknown'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadLogs(pagination.page - 1)}
                className="btn btn-secondary btn-sm"
              >
                ← Previous
              </button>
              <span style={{ fontSize: 'var(--font-size-xs)', alignSelf: 'center' }}>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadLogs(pagination.page + 1)}
                className="btn btn-secondary btn-sm"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
