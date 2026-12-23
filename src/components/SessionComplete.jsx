import React from 'react';
import { CheckCircle2, RotateCcw, Download } from 'lucide-react';

export default function SessionComplete({ session, onStartNew }) {
  const handleDownloadTranscript = () => {
    const lines = [
      `MedhAI Mock Interview Transcript`,
      `Role: ${session.config.role}`,
      `Experience: ${session.config.experienceLevel}`,
      `Difficulty: ${session.config.difficulty}`,
      `Date: ${new Date(session.completedAt || Date.now()).toLocaleString()}`,
      '',
      ...session.turns.flatMap((turn, idx) => [
        `Q${idx + 1} [${turn.isFollowUp ? 'Follow-up' : turn.category}]: ${turn.question}`,
        `A: ${turn.answer || '(skipped)'}`,
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medhai-transcript-${session.config.role.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'session'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="medhai-fade-in mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="medhai-card p-6 text-center sm:p-8">
        <div
          className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--color-success-soft)', color: 'var(--color-success)' }}
        >
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[var(--color-ink)] sm:text-3xl">
          Interview complete!
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Nice work practicing for <strong>{session.config.role}</strong> ({session.config.difficulty}). You
          answered {session.turns.filter((t) => t.answer && t.answer.trim()).length} of {session.turns.length}{' '}
          prompt{session.turns.length === 1 ? '' : 's'}. In <strong>Phase 2</strong>, this screen will unlock your
          full AI-scored report, sample answers, and saved history.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDownloadTranscript}
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--color-ink)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download transcript
          </button>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Start new interview
          </button>
        </div>
      </div>

      <section className="medhai-card space-y-5 p-5 sm:p-7">
        <h2 className="font-display text-lg font-bold text-[var(--color-ink)]">Transcript preview</h2>
        <ol className="space-y-4">
          {session.turns.map((turn, idx) => (
            <li key={`${turn.question}-${idx}`} className="rounded-2xl bg-[var(--color-bg)] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--color-primary)]">
                <span>Q{idx + 1}</span>
                <span className="opacity-40">·</span>
                <span>{turn.isFollowUp ? 'Follow-up' : turn.category}</span>
              </div>
              <p className="text-sm font-semibold text-[var(--color-ink)]">{turn.question}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-ink-muted)]">
                {turn.answer || '(Skipped)'}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
