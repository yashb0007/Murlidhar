'use client';

import { useMurlidhar } from '@/frontend/state/murlidhar-store';

export function ApiErrorBanner() {
  const { error, clearError } = useMurlidhar();
  if (!error) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-4 left-4 right-4 z-[100] mx-auto flex max-w-xl items-center justify-between gap-md rounded-md border border-danger/30 bg-surface px-md py-sm text-danger shadow-lg"
    >
      <span className="font-body text-body-sm">{error}</span>
      <button
        type="button"
        onClick={clearError}
        className="shrink-0 rounded px-sm py-xs font-label text-label underline"
      >
        Dismiss
      </button>
    </div>
  );
}
