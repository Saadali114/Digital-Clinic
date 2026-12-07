import React from 'react';

interface LoadingStateProps {
  message?: string;
  minHeight?: string;
}

export function LoadingState({ message = 'Loading...', minHeight = '300px' }: LoadingStateProps) {
  return (
    <div className="loading-state" style={{ minHeight }} role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>{message}</p>
    </div>
  );
}
