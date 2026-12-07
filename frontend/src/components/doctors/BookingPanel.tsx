'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/apiClient';
import type { ConsultationType, TimeSlot, UserSummary } from '@/types';

interface BookingPanelProps {
  doctorProfileId: string;
  doctorName: string;
  consultationFee: number;
}

export function BookingPanel({
  doctorProfileId,
  doctorName,
  consultationFee,
}: BookingPanelProps) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [consultationType, setConsultationType] = useState<ConsultationType>('VIDEO');
  const [reason, setReason] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [bookingSuccessId, setBookingSuccessId] = useState<string | null>(null);

  const loadSlots = useCallback(async () => {
    setIsLoadingSlots(true);
    setSlotsError(null);
    try {
      const res = await apiClient.doctors.slots(doctorProfileId, { days: 7 });
      setSlots(res.slots || []);
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : 'Unable to load available time slots.');
    } finally {
      setIsLoadingSlots(false);
    }
  }, [doctorProfileId]);

  useEffect(() => {
    loadSlots();
    apiClient.auth
      .me()
      .then((res) => setUser(res.user || null))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, [loadSlots]);

  const datesWithSlots = useMemo(() => {
    const grouped = new Map<string, TimeSlot[]>();
    for (const slot of slots) {
      const existing = grouped.get(slot.date) ?? [];
      existing.push(slot);
      grouped.set(slot.date, existing);
    }
    return grouped;
  }, [slots]);

  const dateKeys = useMemo(() => Array.from(datesWithSlots.keys()), [datesWithSlots]);

  useEffect(() => {
    if (dateKeys.length > 0 && (!selectedDate || !datesWithSlots.has(selectedDate))) {
      setSelectedDate(dateKeys[0]);
      setSelectedSlot('');
    }
  }, [dateKeys, datesWithSlots, selectedDate]);

  const activeDaySlots = selectedDate ? datesWithSlots.get(selectedDate) ?? [] : [];

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) {
      setSubmitError('Please select an available time slot.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await apiClient.appointments.create({
        doctorProfileId,
        startTime: selectedSlot,
        consultationType,
        reason: reason.trim(),
      });
      setBookingSuccessId(res.appointment.id);
      setSelectedSlot('');
      setReason('');
      await loadSlots();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to reserve appointment slot.'
      );
      await loadSlots();
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatSlotTime = (iso: string) =>
    new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      hour12: true,
    }) + ' UTC';

  const formatDateLabel = (yyyyMmDd: string) =>
    new Date(`${yyyyMmDd}T00:00:00.000Z`).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

  return (
    <section className="card" style={{ marginTop: 'var(--space-8)' }} aria-labelledby="booking-heading">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
          paddingBottom: 'var(--space-4)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div>
          <h2 id="booking-heading" style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
            Book a Consultation with {doctorName}
          </h2>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
            Select an available UTC time slot over the next 7 days. Consultation fee: <strong>${consultationFee.toFixed(2)}</strong>
          </p>
        </div>
        <span className="badge badge-doctor">Real-Time Slot Lock</span>
      </div>

      {bookingSuccessId && (
        <div className="alert alert-success" style={{ marginBottom: 'var(--space-6)' }}>
          <div>
            <strong>Appointment Requested!</strong> Your booking request has been submitted and is awaiting confirmation from {doctorName}.{' '}
            <Link href="/patient" style={{ textDecoration: 'underline', fontWeight: 'bold' }}>
              Manage in Patient Portal →
            </Link>
          </div>
        </div>
      )}

      {isLoadingSlots ? (
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', padding: 'var(--space-4) 0' }}>
          Loading doctor availability calendar...
        </p>
      ) : slotsError ? (
        <div className="alert alert-danger">
          <span>{slotsError}</span>
        </div>
      ) : dateKeys.length === 0 ? (
        <div className="alert alert-info">
          <span>
            This practitioner has no open availability slots configured for the next 7 days. Please check back later or browse other specialists.
          </span>
        </div>
      ) : (
        <form onSubmit={handleBook}>
          {/* Date Selector */}
          <div className="form-group">
            <span className="form-label">1. Choose Date (UTC)</span>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              {dateKeys.map((dateKey) => {
                const openCount = (datesWithSlots.get(dateKey) ?? []).filter((s) => s.available).length;
                const isSelected = selectedDate === dateKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDate(dateKey);
                      setSelectedSlot('');
                    }}
                    className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {formatDateLabel(dateKey)} ({openCount})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time Slot Grid */}
          <div className="form-group">
            <span className="form-label">2. Select Time Slot</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 'var(--space-2)' }}>
              {activeDaySlots.map((slot) => {
                const isChosen = selectedSlot === slot.startTime;
                return (
                  <button
                    key={slot.startTime}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setSelectedSlot(slot.startTime)}
                    className={`btn btn-sm ${isChosen ? 'btn-primary' : 'btn-outline'}`}
                    style={{
                      opacity: slot.available ? 1 : 0.4,
                      textDecoration: slot.available ? 'none' : 'line-through',
                    }}
                  >
                    {formatSlotTime(slot.startTime)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Consultation Mode & Reason */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--space-4)' }}>
            <div className="form-group">
              <label htmlFor="consultation-type" className="form-label">
                3. Consultation Type
              </label>
              <select
                id="consultation-type"
                className="form-select"
                value={consultationType}
                onChange={(e) => setConsultationType(e.target.value as ConsultationType)}
              >
                <option value="VIDEO">Online Video Consultation</option>
                <option value="IN_PERSON">In-Person Clinic Visit</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="intake-reason" className="form-label">
                4. Brief Reason for Visit
              </label>
              <input
                id="intake-reason"
                type="text"
                className="form-input"
                placeholder="e.g., Annual heart checkup, persistent headache..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={3}
                maxLength={500}
              />
            </div>
          </div>

          {submitError && (
            <div className="alert alert-danger" style={{ marginTop: 'var(--space-2)' }}>
              <span>{submitError}</span>
            </div>
          )}

          {!authChecked ? null : !user ? (
            <div className="alert alert-info" style={{ marginTop: 'var(--space-4)' }}>
              <div>
                Please{' '}
                <Link href={`/login?callbackUrl=/doctors/${doctorProfileId}`} style={{ textDecoration: 'underline', fontWeight: 'bold' }}>
                  sign in as a Patient
                </Link>{' '}
                or{' '}
                <Link href="/register" style={{ textDecoration: 'underline', fontWeight: 'bold' }}>
                  create a patient account
                </Link>{' '}
                to complete your reservation.
              </div>
            </div>
          ) : user.role !== 'PATIENT' ? (
            <div className="alert alert-info" style={{ marginTop: 'var(--space-4)' }}>
              <span>
                You are currently signed in as <strong>{user.role}</strong>. Switch to a Patient account to book appointments.
              </span>
            </div>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting || !selectedSlot}
              className="btn btn-primary"
              style={{ marginTop: 'var(--space-2)' }}
            >
              {isSubmitting ? 'Reserving Slot...' : 'Confirm Appointment Request'}
            </button>
          )}
        </form>
      )}
    </section>
  );
}
