'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/apiClient';
import type { AvailabilityOverride, AvailabilityRule } from '@/types';

const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function createDefaultWeek(): AvailabilityRule[] {
  return DAYS_OF_WEEK.map((_, dayOfWeek) => ({
    dayOfWeek,
    startTime: '09:00',
    endTime: '17:00',
    slotDurationMinutes: 30,
    isActive: dayOfWeek >= 1 && dayOfWeek <= 5, // Mon-Fri active by default if empty
  }));
}

export function DoctorScheduleManager() {
  const [weeklyRules, setWeeklyRules] = useState<AvailabilityRule[]>(createDefaultWeek());
  const [overrides, setOverrides] = useState<AvailabilityOverride[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingRules, setIsSavingRules] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  // Override form state
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideAvailable, setOverrideAvailable] = useState(false);
  const [overrideStart, setOverrideStart] = useState('10:00');
  const [overrideEnd, setOverrideEnd] = useState('14:00');
  const [overrideReason, setOverrideReason] = useState('');
  const [isSavingOverride, setIsSavingOverride] = useState(false);

  const loadSchedule = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.schedule.get();
      if (res.rules && res.rules.length > 0) {
        const merged = DAYS_OF_WEEK.map((_, idx) => {
          const found = res.rules.find((r) => r.dayOfWeek === idx);
          return (
            found || {
              dayOfWeek: idx,
              startTime: '09:00',
              endTime: '17:00',
              slotDurationMinutes: 30,
              isActive: false,
            }
          );
        });
        setWeeklyRules(merged);
      }
      setOverrides(res.overrides || []);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load schedule configuration.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const updateDayRule = (dayOfWeek: number, patch: Partial<AvailabilityRule>) => {
    setWeeklyRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, ...patch } : r))
    );
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingRules(true);
    setMessage(null);
    try {
      const payload = weeklyRules.map((r) => ({
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        slotDurationMinutes: Number(r.slotDurationMinutes),
        isActive: r.isActive,
      }));
      await apiClient.schedule.updateRules(payload);
      setMessage({ type: 'success', text: 'Weekly availability rules saved (UTC).' });
      await loadSchedule();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to save weekly availability rules.',
      });
    } finally {
      setIsSavingRules(false);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideDate) return;
    setIsSavingOverride(true);
    setMessage(null);
    try {
      await apiClient.schedule.upsertOverride({
        date: overrideDate,
        isAvailable: overrideAvailable,
        startTime: overrideAvailable ? overrideStart : null,
        endTime: overrideAvailable ? overrideEnd : null,
        reason: overrideReason.trim() || null,
      });
      setOverrideDate('');
      setOverrideReason('');
      setMessage({ type: 'success', text: 'Date override saved.' });
      await loadSchedule();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to save date override.',
      });
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleDeleteOverride = async (id: string) => {
    setMessage(null);
    try {
      await apiClient.schedule.deleteOverride(id);
      setOverrides((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to delete date override.',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="card">
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
          Loading availability settings...
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {message && (
        <div className={`alert alert-${message.type}`}>
          <span>{message.text}</span>
        </div>
      )}

      {/* Weekly Recurring Schedule */}
      <form onSubmit={handleSaveRules} className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <div>
            <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
              Weekly Recurring Availability (UTC)
            </h3>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Configure the days and hours patients can book time slots with you.
            </p>
          </div>
          <button type="submit" disabled={isSavingRules} className="btn btn-primary btn-sm">
            {isSavingRules ? 'Saving...' : 'Save Weekly Schedule'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {weeklyRules.map((rule) => (
            <div
              key={rule.dayOfWeek}
              style={{
                display: 'grid',
                gridTemplateColumns: '140px 1fr 1fr 130px',
                gap: 'var(--space-3)',
                alignItems: 'center',
                padding: 'var(--space-3)',
                backgroundColor: 'var(--color-surface-subtle)',
                borderRadius: 'var(--radius-lg)',
                opacity: rule.isActive ? 1 : 0.65,
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--font-size-sm)', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={rule.isActive}
                  onChange={(e) => updateDayRule(rule.dayOfWeek, { isActive: e.target.checked })}
                />
                <span>{DAYS_OF_WEEK[rule.dayOfWeek]}</span>
              </label>

              <div>
                <label className="form-label" style={{ fontSize: '0.7rem' }}>Start (UTC)</label>
                <input
                  type="time"
                  className="form-input"
                  value={rule.startTime}
                  disabled={!rule.isActive}
                  onChange={(e) => updateDayRule(rule.dayOfWeek, { startTime: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.7rem' }}>End (UTC)</label>
                <input
                  type="time"
                  className="form-input"
                  value={rule.endTime}
                  disabled={!rule.isActive}
                  onChange={(e) => updateDayRule(rule.dayOfWeek, { endTime: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.7rem' }}>Slot (min)</label>
                <select
                  className="form-select"
                  value={rule.slotDurationMinutes}
                  disabled={!rule.isActive}
                  onChange={(e) =>
                    updateDayRule(rule.dayOfWeek, { slotDurationMinutes: Number(e.target.value) })
                  }
                >
                  <option value={15}>15 min</option>
                  <option value={20}>20 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </form>

      {/* Date-Specific Overrides */}
      <div className="card">
        <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
          Date Exceptions & Time Off
        </h3>
        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
          Block off specific dates (holidays/leave) or set custom hours for a particular date.
        </p>

        <form onSubmit={handleSaveOverride} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 'var(--space-3)', alignItems: 'end', marginBottom: 'var(--space-5)' }}>
          <div>
            <label htmlFor="override-date" className="form-label">Date</label>
            <input
              id="override-date"
              type="date"
              className="form-input"
              value={overrideDate}
              onChange={(e) => setOverrideDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="override-mode" className="form-label">Availability</label>
            <select
              id="override-mode"
              className="form-select"
              value={overrideAvailable ? 'custom' : 'off'}
              onChange={(e) => setOverrideAvailable(e.target.value === 'custom')}
            >
              <option value="off">Unavailable (Day Off)</option>
              <option value="custom">Custom Hours</option>
            </select>
          </div>

          {overrideAvailable && (
            <>
              <div>
                <label htmlFor="override-start" className="form-label">Start (UTC)</label>
                <input
                  id="override-start"
                  type="time"
                  className="form-input"
                  value={overrideStart}
                  onChange={(e) => setOverrideStart(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="override-end" className="form-label">End (UTC)</label>
                <input
                  id="override-end"
                  type="time"
                  className="form-input"
                  value={overrideEnd}
                  onChange={(e) => setOverrideEnd(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="override-reason" className="form-label">Note (optional)</label>
            <input
              id="override-reason"
              type="text"
              className="form-input"
              placeholder="e.g., Medical conference"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />
          </div>

          <button type="submit" disabled={isSavingOverride} className="btn btn-secondary">
            {isSavingOverride ? 'Adding...' : 'Add Override'}
          </button>
        </form>

        {overrides.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {overrides.map((ov) => (
              <div
                key={ov.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 'var(--space-3)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <div>
                  <strong>{ov.date}</strong>{' '}
                  <span className={`badge ${ov.isAvailable ? 'badge-patient' : 'badge-danger'}`} style={{ marginLeft: 'var(--space-2)' }}>
                    {ov.isAvailable ? `${ov.startTime} - ${ov.endTime} UTC` : 'Unavailable'}
                  </span>
                  {ov.reason && (
                    <span style={{ color: 'var(--color-text-muted)', marginLeft: 'var(--space-2)', fontSize: 'var(--font-size-xs)' }}>
                      ({ov.reason})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteOverride(ov.id)}
                  className="btn btn-outline btn-sm"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
