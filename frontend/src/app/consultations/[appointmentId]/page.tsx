'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient, ApiError } from '@/lib/apiClient';
import type { ConsultationSessionData } from '@/types';
import { LoadingState } from '@/components/ui/LoadingState';
import { ConsultationRoomView } from '@/components/consultations/ConsultationRoomView';

interface PageProps {
  params: Promise<{ appointmentId: string }>;
}

export default function ConsultationPage({ params }: PageProps) {
  const { appointmentId } = use(params);
  const router = useRouter();
  const [consultation, setConsultation] = useState<ConsultationSessionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiClient.consultations
      .getRoom(appointmentId)
      .then((res) => {
        if (mounted) {
          setConsultation(res.consultation);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        if (err instanceof ApiError && err.statusCode === 401) {
          router.push(`/login?callbackUrl=/consultations/${appointmentId}`);
          return;
        }
        if (err instanceof ApiError && err.statusCode === 403) {
          router.push('/unauthorized');
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to open consultation room.');
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [appointmentId, router]);

  if (isLoading) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) var(--space-4)' }}>
        <LoadingState message="Verifying consultation room credentials..." />
      </div>
    );
  }

  if (error || !consultation) {
    return (
      <div className="container" style={{ padding: 'var(--space-12) var(--space-4)' }}>
        <div className="card" style={{ maxWidth: '560px', margin: '0 auto', textAlign: 'center', padding: 'var(--space-8)' }}>
          <h1 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', marginBottom: 'var(--space-2)' }}>
            Consultation Room Unavailable
          </h1>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
            {error || 'This consultation room is not currently accessible.'}
          </p>
          <Link href="/" className="btn btn-primary btn-sm">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return <ConsultationRoomView initialConsultation={consultation} />;
}
