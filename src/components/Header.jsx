import React from 'react';
import { Sparkles, Eye, EyeOff } from 'lucide-react';

export default function Header({ reducedMotion, onToggleReducedMotion, apiStatus, showHomeAction, onGoHome }) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          disabled={!showHomeAction}
          className={`flex items-center gap-2.5 text-left ${showHomeAction ? 'cursor-pointer' : 'cursor-default'}`}
          aria-label="MedhAI home"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ background: 'linear-gradient(135deg, #5B4CE6 0%, #8375F5 100%)' }}
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="font-display block text-lg font-extrabold leading-tight tracking-tight text-[var(--color-ink)]">
              Medh<span className="text-[var(--color-primary)]">AI</span>
            </span>
            <span className="block text-[11px] font-medium leading-none text-[var(--color-ink-muted)]">
              Mock Interview Studio
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {apiStatus && (
            <span
              className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex"
              style={{
                borderColor: apiStatus.configured ? '#b7f0d9' : '#f8d29c',
                backgroundColor: apiStatus.configured ? 'var(--color-success-soft)' : 'var(--color-warning-soft)',
                color: apiStatus.configured ? '#047857' : '#92400e',
              }}
              title={apiStatus.model ? `Model: ${apiStatus.model}` : undefined}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: apiStatus.configured ? 'var(--color-success)' : 'var(--color-warning)',
                }}
              />
              {apiStatus.configured ? `Ready · ${apiStatus.model}` : 'Add API key in .env'}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-muted)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            title="Toggle reduced motion"
          >
            {reducedMotion ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{reducedMotion ? 'Motion off' : 'Reduce motion'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
