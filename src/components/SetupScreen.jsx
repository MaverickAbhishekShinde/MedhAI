import React, { useRef, useState } from 'react';
import {
  Briefcase,
  FileText,
  Upload,
  X,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { extractTextFromPdf } from '../lib/pdf.js';
import ErrorBanner from './ErrorBanner.jsx';

const EXPERIENCE_LEVELS = [
  'Student / Intern',
  'Junior (0–2 yrs)',
  'Mid-level (2–5 yrs)',
  'Senior (5+ yrs)',
  'Lead / Manager',
];

const DIFFICULTIES = [
  {
    value: 'Easy',
    label: 'Easy',
    desc: 'Warm-up & fundamentals',
    badgeBg: 'var(--color-success-soft)',
    badgeColor: '#047857',
  },
  {
    value: 'Medium',
    label: 'Medium',
    desc: 'Realistic role practice',
    badgeBg: 'var(--color-warning-soft)',
    badgeColor: '#92400e',
  },
  {
    value: 'Hard',
    label: 'Hard',
    desc: 'Ambiguity & deep trade-offs',
    badgeBg: 'var(--color-accent-soft)',
    badgeColor: '#c2410c',
  },
];

const LENGTHS = [
  { value: 3, label: '3 questions', note: 'Quick warm-up (~6 min)' },
  { value: 5, label: '5 questions', note: 'Balanced session (~12 min)' },
  { value: 8, label: '8 questions', note: 'Full mock (~20 min)' },
];

const CUSTOM_MODES = [
  {
    value: 'exact',
    label: 'Ask my exact questions',
    desc: 'Uses pasted questions verbatim; creates fresh ones for topics.',
  },
  {
    value: 'similar',
    label: 'Ask similar questions',
    desc: 'Matches skill, format & difficulty in a brand-new scenario.',
  },
  {
    value: 'both',
    label: 'Both',
    desc: 'Includes your samples plus new similar questions.',
  },
];

export default function SetupScreen({
  draft,
  onChangeDraft,
  onStart,
  isStarting,
  error,
  onDismissError,
  resumableSession,
  onResumeSession,
  onDiscardSession,
}) {
  const [resumeMode, setResumeMode] = useState(draft.resumeFileName ? 'pdf' : 'paste');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfMeta, setPdfMeta] = useState(
    draft.resumeFileName ? { fileName: draft.resumeFileName, chars: draft.resumeText.length } : null
  );
  const fileInputRef = useRef(null);

  const update = (patch) => onChangeDraft({ ...draft, ...patch });

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setPdfError('');
    setPdfLoading(true);
    try {
      const result = await extractTextFromPdf(file);
      update({
        resumeText: result.text,
        resumeFileName: result.fileName,
      });
      setPdfMeta({
        fileName: result.fileName,
        pageCount: result.pageCount,
        chars: result.text.length,
      });
    } catch (err) {
      setPdfError(err.message || 'Could not read that PDF. Please paste your resume text instead.');
    } finally {
      setPdfLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearResume = () => {
    update({ resumeText: '', resumeFileName: '' });
    setPdfMeta(null);
    setPdfError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.role.trim()) return;
    onStart();
  };

  const canStart = draft.role.trim().length > 1 && !isStarting && !pdfLoading;

  return (
    <div className="medhai-fade-in mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Intro */}
      <div className="text-center">
        <div
          className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
          style={{ backgroundColor: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Phase 1 · Setup &amp; Text Interview
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--color-ink)] sm:text-4xl">
          Set up your mock interview
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[var(--color-ink-muted)] sm:text-base">
          Tailor the role, difficulty, and context. MedhAI asks one thoughtful question at a time—mixing
          behavioral, role-specific, resume-based, and custom prompts.
        </p>
      </div>

      {/* Resumable Session Banner */}
      {resumableSession && (
        <div
          className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
          style={{
            borderColor: '#cbc6fb',
            backgroundColor: 'var(--color-primary-soft)',
          }}
        >
          <div className="text-sm">
            <p className="font-bold text-[var(--color-primary)]">You have an interview in progress</p>
            <p className="text-[var(--color-ink-muted)]">
              {resumableSession.config.role} · {resumableSession.config.difficulty} ·{' '}
              {resumableSession.turns.length} answer{resumableSession.turns.length === 1 ? '' : 's'} saved
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onResumeSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--color-primary-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Resume
            </button>
            <button
              type="button"
              onClick={onDiscardSession}
              className="rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-ink-muted)] transition hover:text-[var(--color-danger)]"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      <ErrorBanner error={error} onRetry={canStart ? onStart : null} onDismiss={onDismissError} retrying={isStarting} />

      <form onSubmit={handleSubmit} className="medhai-card space-y-7 p-5 sm:p-8">
        {/* Role & Experience */}
        <section className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="role-input" className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
              <Briefcase className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              Target role <span className="text-[var(--color-accent)]">*</span>
            </label>
            <input
              id="role-input"
              type="text"
              required
              value={draft.role}
              onChange={(e) => update({ role: e.target.value })}
              placeholder="e.g. Frontend Engineer, Product Manager"
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 transition focus:border-[var(--color-primary)] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="exp-select" className="mb-1.5 block text-sm font-bold text-[var(--color-ink)]">
              Experience level
            </label>
            <select
              id="exp-select"
              value={draft.experienceLevel}
              onChange={(e) => update({ experienceLevel: e.target.value })}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] transition focus:border-[var(--color-primary)] focus:bg-white"
            >
              {EXPERIENCE_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Difficulty */}
        <section>
          <span className="mb-2 block text-sm font-bold text-[var(--color-ink)]">Difficulty</span>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Interview difficulty">
            {DIFFICULTIES.map((item) => {
              const selected = draft.difficulty === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => update({ difficulty: item.value })}
                  className="rounded-2xl border-2 p-3.5 text-left transition"
                  style={{
                    borderColor: selected ? 'var(--color-primary)' : 'var(--color-border)',
                    backgroundColor: selected ? 'var(--color-primary-soft)' : 'white',
                  }}
                >
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
                    style={{ backgroundColor: item.badgeBg, color: item.badgeColor }}
                  >
                    {item.label}
                  </span>
                  <span className="mt-1.5 block text-xs text-[var(--color-ink-muted)]">{item.desc}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Interview Length */}
        <section>
          <span className="mb-2 block text-sm font-bold text-[var(--color-ink)]">Interview length</span>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Interview length">
            {LENGTHS.map((item) => {
              const selected = Number(draft.totalQuestions) === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => update({ totalQuestions: item.value })}
                  className="rounded-2xl border-2 p-3.5 text-left transition"
                  style={{
                    borderColor: selected ? 'var(--color-primary)' : 'var(--color-border)',
                    backgroundColor: selected ? 'var(--color-primary-soft)' : 'white',
                  }}
                >
                  <span className="block text-sm font-bold text-[var(--color-ink)]">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-[var(--color-ink-muted)]">{item.note}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Resume */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
              <FileText className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              Resume <span className="text-xs font-medium text-[var(--color-ink-muted)]">(optional)</span>
            </span>

            <div className="inline-flex rounded-xl bg-[var(--color-surface-muted)] p-1" role="tablist" aria-label="Resume input method">
              <button
                type="button"
                role="tab"
                aria-selected={resumeMode === 'pdf'}
                onClick={() => setResumeMode('pdf')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  resumeMode === 'pdf'
                    ? 'bg-white text-[var(--color-primary)] shadow-sm'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                Upload PDF
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resumeMode === 'paste'}
                onClick={() => setResumeMode('paste')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  resumeMode === 'paste'
                    ? 'bg-white text-[var(--color-primary)] shadow-sm'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                Paste text
              </button>
            </div>
          </div>

          {resumeMode === 'pdf' ? (
            <div className="space-y-2.5">
              <label
                htmlFor="resume-pdf-input"
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-7 text-center transition hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]/40"
              >
                {pdfLoading ? (
                  <>
                    <Loader2 className="mb-2 h-7 w-7 animate-spin text-[var(--color-primary)]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[var(--color-ink)]">Reading PDF…</span>
                  </>
                ) : (
                  <>
                    <Upload className="mb-2 h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[var(--color-ink)]">
                      Click to upload your resume PDF
                    </span>
                    <span className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                      Parsed locally in your browser using pdf.js (max 10 MB)
                    </span>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  id="resume-pdf-input"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              {pdfError && (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-xl border border-[#f8c6c6] bg-[var(--color-danger-soft)] p-3 text-xs text-[#991b1b] sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {pdfError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setResumeMode('paste')}
                    className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 font-bold text-[#991b1b] shadow-sm hover:bg-neutral-50"
                  >
                    Switch to paste
                  </button>
                </div>
              )}

              {pdfMeta && draft.resumeText && (
                <div
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                  style={{ borderColor: '#b7f0d9', backgroundColor: 'var(--color-success-soft)', color: '#065f46' }}
                >
                  <span className="flex items-center gap-2 truncate font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pdfMeta.fileName}</span>
                    <span className="font-normal opacity-80">
                      ({draft.resumeText.length.toLocaleString()} chars extracted)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={clearResume}
                    className="rounded-lg p-1 hover:bg-black/5"
                    aria-label="Remove uploaded resume"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <textarea
              id="resume-text"
              rows={4}
              value={draft.resumeText}
              onChange={(e) => {
                setPdfMeta(null);
                update({ resumeText: e.target.value, resumeFileName: '' });
              }}
              placeholder="Paste your resume highlights, projects, or experience here…"
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 transition focus:border-[var(--color-primary)] focus:bg-white"
            />
          )}
        </section>

        {/* Job Description */}
        <section>
          <label htmlFor="jd-input" className="mb-1.5 block text-sm font-bold text-[var(--color-ink)]">
            Job description <span className="text-xs font-medium text-[var(--color-ink-muted)]">(optional)</span>
          </label>
          <textarea
            id="jd-input"
            rows={4}
            value={draft.jobDescription}
            onChange={(e) => update({ jobDescription: e.target.value })}
            placeholder="Paste the job posting so questions match the exact skills and responsibilities…"
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 transition focus:border-[var(--color-primary)] focus:bg-white"
          />
        </section>

        {/* Custom Questions or Topics */}
        <section className="space-y-3">
          <div>
            <label htmlFor="custom-q-input" className="block text-sm font-bold text-[var(--color-ink)]">
              Custom questions or topics <span className="text-xs font-medium text-[var(--color-ink-muted)]">(optional)</span>
            </label>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              Paste sample questions, describe areas you want (e.g. &ldquo;product sense and guesstimates&rdquo;), or mix both. These count within your total questions.
            </p>
          </div>

          <textarea
            id="custom-q-input"
            rows={4}
            value={draft.customInput || ''}
            onChange={(e) => update({ customInput: e.target.value })}
            placeholder={'Paste questions or topics, for example:\n• Product sense and guesstimates\n• How would you improve Spotify for commuters?'}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 transition focus:border-[var(--color-primary)] focus:bg-white"
          />

          <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="How to use custom questions">
            {CUSTOM_MODES.map((mode) => {
              const selected = (draft.customMode || 'similar') === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => update({ customMode: mode.value })}
                  className="rounded-xl border-2 p-3 text-left transition"
                  style={{
                    borderColor: selected ? 'var(--color-primary)' : 'var(--color-border)',
                    backgroundColor: selected ? 'var(--color-primary-soft)' : 'white',
                  }}
                >
                  <span className="block text-xs font-bold text-[var(--color-ink)]">{mode.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-[var(--color-ink-muted)]">
                    {mode.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Submit */}
        <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5 sm:flex-row">
          <p className="text-xs text-[var(--color-ink-muted)]">
            No login required. Progress is saved locally in your browser.
          </p>
          <button
            type="submit"
            disabled={!canStart}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-7 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Preparing first question…
              </>
            ) : (
              <>
                Start interview
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
