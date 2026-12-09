'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/apiClient';
import type { ArticleReviewStatus, DiseaseArticleDetail, MedicineArticleDetail } from '@/types';

function splitCsv(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AdminLibraryCmsPanel({ onUpdated }: { onUpdated?: () => void }) {
  const [tab, setTab] = useState<'diseases' | 'medicines'>('diseases');
  const [diseases, setDiseases] = useState<DiseaseArticleDetail[]>([]);
  const [medicines, setMedicines] = useState<MedicineArticleDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  // Disease create form state
  const [dSlug, setDSlug] = useState('');
  const [dName, setDName] = useState('');
  const [dCategory, setDCategory] = useState('General Medicine');
  const [dSummary, setDSummary] = useState('');
  const [dSymptoms, setDSymptoms] = useState('');
  const [dWhenToSee, setDWhenToSee] = useState('');
  const [dSpecialty, setDSpecialty] = useState('General Medicine');
  const [dStatus, setDStatus] = useState<ArticleReviewStatus>('PUBLISHED');

  // Medicine create form state
  const [mSlug, setMSlug] = useState('');
  const [mGeneric, setMGeneric] = useState('');
  const [mBrands, setMBrands] = useState('');
  const [mClass, setMClass] = useState('');
  const [mSummary, setMSummary] = useState('');
  const [mDosage, setMDosage] = useState('');
  const [mWarnings, setMWarnings] = useState('');
  const [mRx, setMRx] = useState(true);
  const [mStatus, setMStatus] = useState<ArticleReviewStatus>('PUBLISHED');

  const [isSaving, setIsSaving] = useState(false);

  const loadLibraries = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dRes, mRes] = await Promise.all([
        apiClient.admin.listDiseases(),
        apiClient.admin.listMedicines(),
      ]);
      setDiseases(dRes.data || []);
      setMedicines(mRes.data || []);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load medical library CMS.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibraries();
  }, [loadLibraries]);

  const handleCreateDisease = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      await apiClient.admin.createDisease({
        slug: dSlug.trim().toLowerCase(),
        name: dName.trim(),
        category: dCategory.trim(),
        summary: dSummary.trim(),
        symptoms: splitCsv(dSymptoms),
        whenToSeeDoctor: dWhenToSee.trim(),
        recommendedSpecialty: dSpecialty.trim() || null,
        reviewStatus: dStatus,
      });
      setDSlug('');
      setDName('');
      setDSummary('');
      setDSymptoms('');
      setDWhenToSee('');
      setMessage({ type: 'success', text: 'Disease article created.' });
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to create disease article.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      await apiClient.admin.createMedicine({
        slug: mSlug.trim().toLowerCase(),
        genericName: mGeneric.trim(),
        brandNames: splitCsv(mBrands),
        drugClass: mClass.trim(),
        summary: mSummary.trim(),
        dosageGuidance: mDosage.trim(),
        warnings: splitCsv(mWarnings),
        requiresPrescription: mRx,
        reviewStatus: mStatus,
      });
      setMSlug('');
      setMGeneric('');
      setMBrands('');
      setMClass('');
      setMSummary('');
      setMDosage('');
      setMWarnings('');
      setMessage({ type: 'success', text: 'Medicine monograph created.' });
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Failed to create medicine monograph.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleDiseaseStatus = async (d: DiseaseArticleDetail) => {
    const next: ArticleReviewStatus = d.reviewStatus === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    try {
      await apiClient.admin.updateDisease(d.id, { reviewStatus: next });
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({ type: 'danger', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const deleteDisease = async (id: string) => {
    try {
      await apiClient.admin.deleteDisease(id);
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({ type: 'danger', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const toggleMedicineStatus = async (m: MedicineArticleDetail) => {
    const next: ArticleReviewStatus = m.reviewStatus === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    try {
      await apiClient.admin.updateMedicine(m.id, { reviewStatus: next });
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({ type: 'danger', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const deleteMedicine = async (id: string) => {
    try {
      await apiClient.admin.deleteMedicine(id);
      await loadLibraries();
      onUpdated?.();
    } catch (err) {
      setMessage({ type: 'danger', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <div>
            <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)' }}>
              Medical Libraries Content Management
            </h2>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Create, publish, archive, or remove Disease Encyclopedia and Medicine Reference articles.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button
              type="button"
              onClick={() => setTab('diseases')}
              className={`btn btn-sm ${tab === 'diseases' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Diseases ({diseases.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('medicines')}
              className={`btn btn-sm ${tab === 'medicines' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Medicines ({medicines.length})
            </button>
          </div>
        </div>

        {message && (
          <div className={`alert alert-${message.type}`}>
            <span>{message.text}</span>
          </div>
        )}

        {tab === 'diseases' ? (
          <form onSubmit={handleCreateDisease} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-3)', padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-6)' }}>
            <input className="form-input" placeholder="Slug (e.g. seasonal-flu)" value={dSlug} onChange={(e) => setDSlug(e.target.value)} required />
            <input className="form-input" placeholder="Condition Name" value={dName} onChange={(e) => setDName(e.target.value)} required />
            <input className="form-input" placeholder="Category (e.g. Respiratory)" value={dCategory} onChange={(e) => setDCategory(e.target.value)} required />
            <input className="form-input" placeholder="Recommended Specialty" value={dSpecialty} onChange={(e) => setDSpecialty(e.target.value)} />
            <input className="form-input" placeholder="Symptoms (comma-separated)" value={dSymptoms} onChange={(e) => setDSymptoms(e.target.value)} />
            <select className="form-select" value={dStatus} onChange={(e) => setDStatus(e.target.value as ArticleReviewStatus)}>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
            <textarea className="form-textarea" style={{ gridColumn: '1 / -1' }} rows={2} placeholder="Clinical Summary (min 10 chars)" value={dSummary} onChange={(e) => setDSummary(e.target.value)} required minLength={10} />
            <textarea className="form-textarea" style={{ gridColumn: '1 / -1' }} rows={2} placeholder="When to See a Doctor guidance" value={dWhenToSee} onChange={(e) => setDWhenToSee(e.target.value)} required minLength={5} />
            <button type="submit" disabled={isSaving} className="btn btn-primary btn-sm">
              {isSaving ? 'Saving...' : 'Add Disease Article'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreateMedicine} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-3)', padding: 'var(--space-4)', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-6)' }}>
            <input className="form-input" placeholder="Slug (e.g. azithromycin)" value={mSlug} onChange={(e) => setMSlug(e.target.value)} required />
            <input className="form-input" placeholder="Generic Name" value={mGeneric} onChange={(e) => setMGeneric(e.target.value)} required />
            <input className="form-input" placeholder="Brand Names (comma-separated)" value={mBrands} onChange={(e) => setMBrands(e.target.value)} />
            <input className="form-input" placeholder="Drug Class" value={mClass} onChange={(e) => setMClass(e.target.value)} required />
            <input className="form-input" placeholder="Warnings (comma-separated)" value={mWarnings} onChange={(e) => setMWarnings(e.target.value)} />
            <select className="form-select" value={mRx ? 'rx' : 'otc'} onChange={(e) => setMRx(e.target.value === 'rx')}>
              <option value="rx">Prescription (Rx)</option>
              <option value="otc">Over-the-Counter (OTC)</option>
            </select>
            <select className="form-select" value={mStatus} onChange={(e) => setMStatus(e.target.value as ArticleReviewStatus)}>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
            <textarea className="form-textarea" style={{ gridColumn: '1 / -1' }} rows={2} placeholder="Monograph Summary (min 10 chars)" value={mSummary} onChange={(e) => setMSummary(e.target.value)} required minLength={10} />
            <textarea className="form-textarea" style={{ gridColumn: '1 / -1' }} rows={2} placeholder="Dosage Guidance" value={mDosage} onChange={(e) => setMDosage(e.target.value)} required minLength={5} />
            <button type="submit" disabled={isSaving} className="btn btn-primary btn-sm">
              {isSaving ? 'Saving...' : 'Add Medicine Monograph'}
            </button>
          </form>
        )}

        {isLoading ? (
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
            Loading catalog...
          </p>
        ) : tab === 'diseases' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {diseases.map((d) => (
              <div
                key={d.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-3)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <div>
                  <strong>{d.name}</strong>{' '}
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    ({d.category} • /{d.slug})
                  </span>{' '}
                  <span className={`badge ${d.reviewStatus === 'PUBLISHED' ? 'badge-patient' : 'badge-admin'}`}>
                    {d.reviewStatus}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <button type="button" onClick={() => toggleDiseaseStatus(d)} className="btn btn-outline btn-sm">
                    {d.reviewStatus === 'PUBLISHED' ? 'Archive' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => deleteDisease(d.id)} className="btn btn-danger btn-sm">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {medicines.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-3)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--font-size-sm)',
                }}
              >
                <div>
                  <strong>{m.genericName}</strong>{' '}
                  <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    ({m.drugClass} • /{m.slug})
                  </span>{' '}
                  <span className={`badge ${m.reviewStatus === 'PUBLISHED' ? 'badge-patient' : 'badge-admin'}`}>
                    {m.reviewStatus}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <button type="button" onClick={() => toggleMedicineStatus(m)} className="btn btn-outline btn-sm">
                    {m.reviewStatus === 'PUBLISHED' ? 'Archive' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => deleteMedicine(m.id)} className="btn btn-danger btn-sm">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
