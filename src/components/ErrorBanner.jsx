import React from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';

export default function ErrorBanner({ error, onRetry, onDismiss, retrying = false }) {
  if (!error) return null;

  const isRateLimit = error.code === 'RATE_LIMITED';

  return (
    <div
      role="alert"
      className="medhai-fade-in flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{
        borderColor: isRateLimit ? '#f8d29c' : '#f8c6c6',
        backgroundColor: isRateLimit ? 'var(--color-warning-soft)' : 'var(--color-danger-soft)',
        color: isRateLimit ? '#92400e' : '#991b1b',
      }}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="text-sm leading-relaxed">
          <p className="font-semibold">
            {isRateLimit ? 'Rate limit reached — your answer is safe' : 'Something got in the way'}
          </p>
          <p className="opacity-90">{error.message}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold shadow-sm transition hover:bg-neutral-50 disabled:opacity-60"
            style={{ color: isRateLimit ? '#92400e' : '#991b1b' }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            {retrying ? 'Retrying…' : 'Retry'}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 opacity-70 transition hover:bg-black/5 hover:opacity-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
