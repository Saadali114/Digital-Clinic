import React from 'react';
import Link from 'next/link';
import type { PublicDoctor } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface DoctorCardProps {
  doctor: PublicDoctor;
}

export function DoctorCard({ doctor }: DoctorCardProps) {
  const initials = doctor.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  return (
    <article className="doctor-card">
      <div className="doctor-card-header">
        <div className="doctor-avatar" aria-hidden="true">
          {initials || 'DR'}
        </div>
        <div className="doctor-meta">
          <h3 className="doctor-name">
            <span>{doctor.name}</span>
            <StatusBadge type="verification" value={doctor.verificationStatus} />
          </h3>
          <div className="doctor-specialty">{doctor.specialization}</div>
        </div>
      </div>

      <div className="doctor-details-pills">
        <span className="doctor-pill">
          {doctor.yearsOfExperience} {doctor.yearsOfExperience === 1 ? 'Year' : 'Years'} Exp.
        </span>
        {doctor.qualifications && doctor.qualifications.length > 0 && (
          <span className="doctor-pill">
            {doctor.qualifications.join(', ')}
          </span>
        )}
      </div>

      <div className="doctor-card-footer">
        <div className="doctor-fee">
          <span className="doctor-fee-label">Consultation Fee</span>
          <span className="doctor-fee-amount">${doctor.consultationFee.toFixed(2)}</span>
        </div>
        <Link href={`/doctors/${doctor.id}`} className="btn btn-outline btn-sm">
          View Profile
        </Link>
      </div>
    </article>
  );
}
