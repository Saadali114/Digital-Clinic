import React from 'react';
import type { AppointmentStatus, Role, VerificationStatus } from '@/types';

interface StatusBadgeProps {
  type: 'role' | 'verification' | 'appointment';
  value: Role | VerificationStatus | AppointmentStatus;
}

const APPOINTMENT_STYLES: Record<AppointmentStatus, { label: string; className: string }> = {
  REQUESTED: { label: 'Requested', className: 'badge badge-admin' },
  CONFIRMED: { label: 'Confirmed', className: 'badge badge-patient' },
  IN_PROGRESS: { label: 'In Progress', className: 'badge badge-doctor' },
  COMPLETED: { label: 'Completed', className: 'badge badge-doctor' },
  CANCELLED: { label: 'Cancelled', className: 'badge badge-danger' },
  NO_SHOW: { label: 'No Show', className: 'badge badge-danger' },
};

export function StatusBadge({ type, value }: StatusBadgeProps) {
  if (type === 'role') {
    return <span className={`badge badge-${value.toLowerCase()}`}>{value}</span>;
  }

  if (type === 'appointment') {
    const config = APPOINTMENT_STYLES[value as AppointmentStatus];
    if (config) {
      return <span className={config.className}>{config.label}</span>;
    }
    return <span className="badge">{value}</span>;
  }

  if (value === 'VERIFIED') {
    return (
      <span className="doctor-badge-verified">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Verified Practitioner
      </span>
    );
  }

  if (value === 'PENDING') {
    return (
      <span className="badge badge-admin">
        Verification Pending
      </span>
    );
  }

  return (
    <span className="badge badge-danger">
      {value}
    </span>
  );
}
