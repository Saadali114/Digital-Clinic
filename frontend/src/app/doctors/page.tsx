'use client';

import { Suspense, useEffect, useState, useTransition } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import type { PublicDoctor, PaginationMeta } from '@/types';
import { DoctorCard } from '@/components/doctors/DoctorCard';
import { LoadingState } from '@/components/ui/LoadingState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';

function DoctorDirectoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const currentSpecialty = searchParams.get('specialty') || '';
  const currentSearch = searchParams.get('search') || '';
  const currentMinFee = searchParams.get('minFee') || '';
  const currentMaxFee = searchParams.get('maxFee') || '';
  const currentSort = searchParams.get('sort') || 'experience_desc';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Local form state
  const [searchInput, setSearchInput] = useState(currentSearch);
  const [specialtyInput, setSpecialtyInput] = useState(currentSpecialty);
  const [minFeeInput, setMinFeeInput] = useState(currentMinFee);
  const [maxFeeInput, setMaxFeeInput] = useState(currentMaxFee);
  const [sortInput, setSortInput] = useState(currentSort);

  // Sync state if URL changes externally
  useEffect(() => {
    setSearchInput(currentSearch);
    setSpecialtyInput(currentSpecialty);
    setMinFeeInput(currentMinFee);
    setMaxFeeInput(currentMaxFee);
    setSortInput(currentSort);
  }, [currentSearch, currentSpecialty, currentMinFee, currentMaxFee, currentSort]);

  // Load specialties once
  useEffect(() => {
    let mounted = true;
    apiClient.doctors
      .specialties()
      .then((res) => {
        if (mounted && res.specialties) {
          setSpecialties(res.specialties);
        }
      })
      .catch((err) => {
        console.error('Failed to load specialties:', err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch doctors on parameter change
  const fetchDoctors = () => {
    setIsLoading(true);
    setError(null);

    const min = currentMinFee ? parseFloat(currentMinFee) : undefined;
    const max = currentMaxFee ? parseFloat(currentMaxFee) : undefined;

    apiClient.doctors
      .list({
        search: currentSearch || undefined,
        specialty: currentSpecialty || undefined,
        minFee: !isNaN(min as number) ? min : undefined,
        maxFee: !isNaN(max as number) ? max : undefined,
        sort: currentSort,
        page: currentPage,
        limit: 12,
      })
      .then((res) => {
        setDoctors(res.data || []);
        setPagination(
          res.pagination || {
            total: 0,
            page: currentPage,
            limit: 12,
            totalPages: 1,
          }
        );
      })
      .catch((err) => {
        setError(err.message || 'Unable to retrieve doctor directory.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchDoctors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSearch, currentSpecialty, currentMinFee, currentMaxFee, currentSort, currentPage]);

  const updateFilters = (newPage = 1) => {
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set('search', searchInput.trim());
    if (specialtyInput) params.set('specialty', specialtyInput);
    if (minFeeInput) params.set('minFee', minFeeInput);
    if (maxFeeInput) params.set('maxFee', maxFeeInput);
    if (sortInput) params.set('sort', sortInput);
    if (newPage > 1) params.set('page', String(newPage));

    startTransition(() => {
      router.push(`/doctors?${params.toString()}`);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilters(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSpecialtyInput('');
    setMinFeeInput('');
    setMaxFeeInput('');
    setSortInput('experience_desc');
    startTransition(() => {
      router.push('/doctors');
    });
  };

  return (
    <div className="container" style={{ padding: 'var(--space-8) var(--space-4)' }}>
      {/* Directory Page Header */}
      <div style={{ marginBottom: 'var(--space-8)' }}>
        <span className="section-eyebrow">Practitioner Directory</span>
        <h1 style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
          Find Verified Doctors
        </h1>
        <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-secondary)', maxWidth: '640px' }}>
          Browse licensed medical practitioners with confirmed credentials, transparent fees, and clinical specializations.
        </p>
      </div>

      <div className="directory-layout">
        {/* Filters Sidebar */}
        <aside className="filter-sidebar" aria-label="Directory Filters">
          <div className="filter-sidebar-title">
            <span>Filter Specialists</span>
            {(currentSearch || currentSpecialty || currentMinFee || currentMaxFee || currentSort !== 'experience_desc') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn btn-outline btn-sm"
                style={{ fontSize: 'var(--font-size-xs)', padding: '2px 8px' }}
              >
                Reset All
              </button>
            )}
          </div>

          <form onSubmit={handleSearchSubmit}>
            <div className="form-group">
              <label htmlFor="search-input" className="form-label">
                Search Practitioner
              </label>
              <input
                id="search-input"
                type="text"
                className="form-input"
                placeholder="Name or specialty..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="specialty-select" className="form-label">
                Medical Specialty
              </label>
              <select
                id="specialty-select"
                className="form-select"
                value={specialtyInput}
                onChange={(e) => setSpecialtyInput(e.target.value)}
              >
                <option value="">All Specialties</option>
                {specialties.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sort-select" className="form-label">
                Sort By
              </label>
              <select
                id="sort-select"
                className="form-select"
                value={sortInput}
                onChange={(e) => setSortInput(e.target.value)}
              >
                <option value="experience_desc">Most Experienced First</option>
                <option value="fee_asc">Consultation Fee: Low to High</option>
                <option value="fee_desc">Consultation Fee: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <div className="form-group">
              <span className="form-label">Fee Range ($)</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
                <input
                  type="number"
                  className="form-input"
                  placeholder="Min"
                  min="0"
                  value={minFeeInput}
                  onChange={(e) => setMinFeeInput(e.target.value)}
                  aria-label="Minimum fee"
                />
                <input
                  type="number"
                  className="form-input"
                  placeholder="Max"
                  min="0"
                  value={maxFeeInput}
                  onChange={(e) => setMaxFeeInput(e.target.value)}
                  aria-label="Maximum fee"
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 'var(--space-2)' }}>
              Apply Filters
            </button>
          </form>
        </aside>

        {/* Directory Results Area */}
        <main>
          {/* Top Bar with Result Count */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 'var(--space-6)',
              paddingBottom: 'var(--space-3)',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <div>
              <strong style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-primary)' }}>
                {pagination.total} {pagination.total === 1 ? 'Doctor' : 'Doctors'} Found
              </strong>
              {currentSpecialty && (
                <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', marginLeft: 'var(--space-2)' }}>
                  in {currentSpecialty}
                </span>
              )}
            </div>

            <span className="badge badge-doctor" style={{ fontSize: 'var(--font-size-xs)' }}>
              All Results Verified
            </span>
          </div>

          {/* Results display */}
          {isLoading ? (
            <LoadingState message="Searching verified doctors..." />
          ) : error ? (
            <ErrorState
              title="Failed to Load Directory"
              message={error}
              onRetry={fetchDoctors}
            />
          ) : doctors.length === 0 ? (
            <EmptyState
              title="No Doctors Match Your Search"
              description="Try adjusting your specialty or fee filter parameters, or clear search keywords to view all verified practitioners."
              actionText="Reset Filters"
              onActionClick={handleResetFilters}
            />
          ) : (
            <>
              <div className="doctor-grid">
                {doctors.map((doctor) => (
                  <DoctorCard key={doctor.id} doctor={doctor} />
                ))}
              </div>

              {/* Pagination Controls */}
              {pagination.totalPages > 1 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 'var(--space-4)',
                    marginTop: 'var(--space-10)',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => updateFilters(pagination.page - 1)}
                  >
                    ← Previous
                  </button>

                  <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateFilters(pagination.page + 1)}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function DoctorDirectoryPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading practitioner directory..." />}>
      <DoctorDirectoryContent />
    </Suspense>
  );
}
