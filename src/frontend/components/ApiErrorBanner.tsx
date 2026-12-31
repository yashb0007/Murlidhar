'use client';

import { useMurlidhar } from '@/frontend/state/murlidhar-store';

export function ApiErrorBanner() {
  const { error, clearError } = useMurlidhar();
  if (!error) return null;

  return (
    <div
      role="alert"
      className="rise-in fixed inset-x-md bottom-md z-[100] mx-auto flex max-w-xl items-center justify-between gap-md rounded-md border border-danger/30 bg-surface py-xs pl-md pr-sm text-danger shadow-md"
    >
      <span className="font-body text-body-sm">{error}</span>
      <button
        type="button"
        onClick={clearError}
        className="btn btn-sm shrink-0 text-ink hover:bg-surface-2"
      >
        Dismiss
      </button>
    </div>
  );
}
