'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface LibraryFilterBarProps {
  basePath: '/diseases' | '/medicines';
  searchPlaceholder: string;
  filterLabel: string;
  filterParamName: 'category' | 'drugClass';
  filterOptions: string[];
  currentSearch: string;
  currentFilter: string;
  currentLetter: string;
  currentPrescription?: 'all' | 'rx' | 'otc';
  showPrescriptionFilter?: boolean;
}

export function LibraryFilterBar({
  basePath,
  searchPlaceholder,
  filterLabel,
  filterParamName,
  filterOptions,
  currentSearch,
  currentFilter,
  currentLetter,
  currentPrescription = 'all',
  showPrescriptionFilter = false,
}: LibraryFilterBarProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(currentSearch);
  const [filterInput, setFilterInput] = useState(currentFilter);
  const [rxInput, setRxInput] = useState<'all' | 'rx' | 'otc'>(currentPrescription);

  useEffect(() => {
    setSearchInput(currentSearch);
    setFilterInput(currentFilter);
    setRxInput(currentPrescription);
  }, [currentSearch, currentFilter, currentPrescription]);

  const navigateWithParams = (overrides: {
    search?: string;
    filter?: string;
    letter?: string;
    prescription?: 'all' | 'rx' | 'otc';
  }) => {
    const sp = new URLSearchParams();
    const s = overrides.search !== undefined ? overrides.search : searchInput.trim();
    const f = overrides.filter !== undefined ? overrides.filter : filterInput;
    const l = overrides.letter !== undefined ? overrides.letter : currentLetter;
    const p = overrides.prescription !== undefined ? overrides.prescription : rxInput;

    if (s) sp.set('search', s);
    if (f) sp.set(filterParamName, f);
    if (l) sp.set('letter', l);
    if (showPrescriptionFilter && p && p !== 'all') sp.set('prescription', p);

    const qs = sp.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWithParams({});
  };

  const handleReset = () => {
    setSearchInput('');
    setFilterInput('');
    setRxInput('all');
    router.push(basePath);
  };

  const hasActiveFilters =
    Boolean(currentSearch) ||
    Boolean(currentFilter) ||
    Boolean(currentLetter) ||
    (showPrescriptionFilter && currentPrescription !== 'all');

  return (
    <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'grid',
          gridTemplateColumns: showPrescriptionFilter
            ? '2fr 1.2fr 1fr auto'
            : '2fr 1.2fr auto',
          gap: 'var(--space-3)',
          alignItems: 'end',
          marginBottom: 'var(--space-4)',
        }}
      >
        <div>
          <label htmlFor="library-search" className="form-label">
            Search
          </label>
          <input
            id="library-search"
            type="text"
            className="form-input"
            placeholder={searchPlaceholder}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="library-filter" className="form-label">
            {filterLabel}
          </label>
          <select
            id="library-filter"
            className="form-select"
            value={filterInput}
            onChange={(e) => {
              const val = e.target.value;
              setFilterInput(val);
              navigateWithParams({ filter: val });
            }}
          >
            <option value="">All {filterLabel}s</option>
            {filterOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {showPrescriptionFilter && (
          <div>
            <label htmlFor="library-rx" className="form-label">
              Access Type
            </label>
            <select
              id="library-rx"
              className="form-select"
              value={rxInput}
              onChange={(e) => {
                const val = e.target.value as 'all' | 'rx' | 'otc';
                setRxInput(val);
                navigateWithParams({ prescription: val });
              }}
            >
              <option value="all">All (Rx & OTC)</option>
              <option value="rx">Prescription (Rx)</option>
              <option value="otc">Over-the-Counter (OTC)</option>
            </select>
          </div>
        )}

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {hasActiveFilters && (
            <button type="button" onClick={handleReset} className="btn btn-outline">
              Reset
            </button>
          )}
        </div>
      </form>

      {/* A-Z Alphabet Index */}
      <div aria-label="Alphabetical Index">
        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)', fontWeight: 600 }}>
          Browse A–Z
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          <button
            type="button"
            onClick={() => navigateWithParams({ letter: '' })}
            className={`btn btn-sm ${!currentLetter ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '2px 8px', fontSize: '0.72rem' }}
          >
            All
          </button>
          {ALPHABET.map((char) => {
            const active = currentLetter === char;
            return (
              <button
                key={char}
                type="button"
                onClick={() => navigateWithParams({ letter: active ? '' : char })}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                style={{ minWidth: '28px', padding: '2px 6px', fontSize: '0.72rem' }}
              >
                {char}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
