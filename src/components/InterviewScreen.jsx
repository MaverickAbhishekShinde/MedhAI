import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Clock,
  ArrowRight,
  SkipForward,
  Loader2,
  MessageSquare,
  Lightbulb,
  LogOut,
  Mic,
  Square,
  AlertCircle,
} from 'lucide-react';
import { isTtsSupported, speakText, stopSpeaking } from '../lib/tts.js';
import { createSpeechSession, isSpeechRecognitionSupported } from '../lib/speech.js';
import ErrorBanner from './ErrorBanner.jsx';

const CATEGORY_STYLES = {
  'Core Concepts & Fundamentals': { label: 'Core concepts', bg: '#e0f2fe', color: '#0369a1' },
  'Practical Skills & Methods': { label: 'Practical skills', bg: '#e6fbf3', color: '#047857' },
  'Problem Solving & Judgement': { label: 'Problem solving', bg: '#f3e8ff', color: '#6b21a8' },
  Behavioural: { label: 'Behavioural', bg: '#eeecfe', color: '#4939d6' },
  'Resume & Job Fit': { label: 'Resume & job fit', bg: '#e0f2fe', color: '#0369a1' },
  Custom: { label: 'Your custom question', bg: '#fef5e4', color: '#92400e' },
  'follow-up': { label: 'Quick follow-up', bg: '#fff0eb', color: '#c2410c' },
  // Legacy fallback
  behavioral: { label: 'Behavioural', bg: '#eeecfe', color: '#4939d6' },
  'role-specific': { label: 'Practical skills', bg: '#e6fbf3', color: '#047857' },
  'resume-based': { label: 'Resume & job fit', bg: '#e0f2fe', color: '#0369a1' },
  custom: { label: 'Your custom question', bg: '#fef5e4', color: '#92400e' },
};

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function InterviewScreen({
  config,
  currentQuestion,
  mainQuestionsAsked,
  draftAnswer,
  onChangeDraftAnswer,
  onSubmitAnswer,
  onSkipQuestion,
  isLoading,
  error,
  onRetry,
  onDismissError,
  onExit,
}) {
  const [questionSeconds, setQuestionSeconds] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsNotice, setTtsNotice] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState(null);
  const textareaRef = useRef(null);
  const speechSessionRef = useRef(null);
  const baseAnswerRef = useRef('');
  const ttsSupported = isTtsSupported();
  const speechSupported = isSpeechRecognitionSupported();

  const totalQuestions = Number(config.totalQuestions) || 5;
  const displayNumber = currentQuestion.isFollowUp
    ? mainQuestionsAsked
    : Math.min(mainQuestionsAsked, totalQuestions);
  const progressPct = Math.min(100, Math.round((displayNumber / totalQuestions) * 100));

  const categoryKey = currentQuestion.isFollowUp ? 'follow-up' : currentQuestion.area || currentQuestion.category;
  const categoryMeta = CATEGORY_STYLES[categoryKey] || {
    label: categoryKey || 'Question',
    bg: '#eeecfe',
    color: '#4939d6',
  };

  const stopVoiceCapture = () => {
    if (speechSessionRef.current) {
      speechSessionRef.current.stop();
      speechSessionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  };

  // Reset timer, audio, voice capture and focus editor when a new question arrives
  useEffect(() => {
    setQuestionSeconds(0);
    setTtsNotice('');
    setVoiceError(null);
    stopVoiceCapture();
    stopSpeaking();
    setIsSpeaking(false);
    textareaRef.current?.focus();
  }, [currentQuestion.question]);

  // Calm count-up timer
  useEffect(() => {
    if (isLoading) return undefined;
    const interval = setInterval(() => {
      setQuestionSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isLoading, currentQuestion.question]);

  // Cleanup speech & mic on unmount
  useEffect(
    () => () => {
      stopSpeaking();
      if (speechSessionRef.current) {
        speechSessionRef.current.abort();
        speechSessionRef.current = null;
      }
    },
    []
  );

  const handleToggleReadAloud = () => {
    setTtsNotice('');
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    // Pause mic if speaking so the question audio doesn't get transcribed
    if (isListening) stopVoiceCapture();
    const started = speakText(currentQuestion.question, {
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setIsSpeaking(false);
        setTtsNotice(msg);
      },
    });
    if (started) setIsSpeaking(true);
  };

  const handleToggleVoiceInput = () => {
    setVoiceError(null);

    if (isListening) {
      stopVoiceCapture();
      return;
    }

    if (!speechSupported) {
      setVoiceError({
        code: 'UNSUPPORTED',
        message: 'Voice input is not supported in this browser. Try Chrome, Edge, or Safari—or type your answer below.',
      });
      return;
    }

    // Stop question playback so mic captures only the candidate's voice
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    }

    baseAnswerRef.current = draftAnswer.trim();

    const session = createSpeechSession({
      onTranscript: ({ finalText, interimText }) => {
        const prefix = baseAnswerRef.current;
        const combined = [prefix, finalText].filter(Boolean).join(' ').trim();
        onChangeDraftAnswer(combined);
        setInterimTranscript(interimText);
      },
      onError: (err) => {
        setVoiceError(err);
        setIsListening(false);
        setInterimTranscript('');
        speechSessionRef.current = null;
      },
      onEnd: () => {
        setIsListening(false);
        setInterimTranscript('');
        speechSessionRef.current = null;
      },
    });

    if (!session) return;

    try {
      speechSessionRef.current = session;
      session.start();
      setIsListening(true);
    } catch {
      speechSessionRef.current = null;
      setIsListening(false);
      setVoiceError({
        code: 'START_FAILED',
        message: 'Could not start the microphone right now. Please try again or type your answer.',
      });
    }
  };

  const handleSubmit = () => {
    stopVoiceCapture();
    onSubmitAnswer();
  };

  const handleSkip = () => {
    stopVoiceCapture();
    onSkipQuestion();
  };

  const handleExitClick = () => {
    stopVoiceCapture();
    onExit();
  };

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && draftAnswer.trim() && !isLoading) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const wordCount = draftAnswer.trim() ? draftAnswer.trim().split(/\s+/).length : 0;

  return (
    <div className="medhai-fade-in mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-9">
      {/* Top Progress Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-ink-muted)]">
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-ink)]">
              Question {displayNumber} of {totalQuestions}
            </span>
            <span className="opacity-40">·</span>
            <span>{config.role}</span>
            <span className="hidden rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] sm:inline">
              {config.difficulty}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1 tabular-nums text-[var(--color-ink-muted)]"
              aria-label={`Elapsed time for this question: ${formatTime(questionSeconds)}`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatTime(questionSeconds)}
            </span>
            <button
              type="button"
              onClick={handleExitClick}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-ink-muted)] transition hover:bg-white hover:text-[var(--color-ink)]"
              title="Exit to setup (your draft is saved)"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Interview progress"
        >
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #5B4CE6 0%, #8375F5 100%)',
            }}
          />
        </div>
      </div>

      <ErrorBanner error={error} onRetry={onRetry} onDismiss={onDismissError} retrying={isLoading} />

      {/* Question Card */}
      <article className="medhai-card p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: categoryMeta.bg, color: categoryMeta.color }}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {categoryMeta.label}
            </span>
            {currentQuestion.isCustom && !currentQuestion.isFollowUp && (
              <span
                className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: '#fef5e4', color: '#92400e' }}
              >
                Custom
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleReadAloud}
            disabled={!ttsSupported}
            aria-pressed={isSpeaking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-muted)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-45"
            title={ttsSupported ? 'Read question aloud' : 'Read aloud is not supported in this browser'}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                Stop audio
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Read aloud
              </>
            )}
          </button>
        </div>

        {ttsNotice && <p className="mb-3 text-xs text-[var(--color-ink-muted)]">{ttsNotice}</p>}

        <h2
          className="font-display text-xl font-bold leading-snug text-[var(--color-ink)] sm:text-2xl"
          aria-live="polite"
        >
          {currentQuestion.question}
        </h2>

        {currentQuestion.focusHint && (
          <p className="mt-4 inline-flex items-start gap-2 rounded-xl bg-[var(--color-bg)] px-3.5 py-2 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
            <span>{currentQuestion.focusHint}</span>
          </p>
        )}
      </article>

      {/* Calm, Uncluttered Answer Card */}
      <div className="medhai-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <label htmlFor="answer-textarea" className="text-sm font-bold text-[var(--color-ink)]">
              Your answer
            </label>
            {isListening && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--color-accent-soft)', color: '#c2410c' }}
                aria-live="polite"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-accent)]" aria-hidden="true" />
                Listening…
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--color-ink-muted)]">
              {wordCount} word{wordCount === 1 ? '' : 's'}
              <span className="hidden sm:inline"> · Cmd/Ctrl + Enter</span>
            </span>
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isLoading || !speechSupported}
              aria-pressed={isListening}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45"
              style={
                isListening
                  ? {
                      borderColor: 'var(--color-accent)',
                      backgroundColor: 'var(--color-accent)',
                      color: '#ffffff',
                    }
                  : {
                      borderColor: 'var(--color-border)',
                      backgroundColor: '#ffffff',
                      color: 'var(--color-primary)',
                    }
              }
              title={
                speechSupported
                  ? isListening
                    ? 'Stop voice input'
                    : 'Answer by speaking (edit transcript anytime)'
                  : 'Voice input is not supported in this browser'
              }
            >
              {isListening ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop mic
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Speak answer
                </>
              )}
            </button>
          </div>
        </div>

        {!speechSupported && (
          <p className="rounded-xl bg-[var(--color-bg)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
            Voice input isn&apos;t supported in this browser. You can type your answer below (Chrome, Edge, or Safari support voice input).
          </p>
        )}

        {voiceError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#f8d29c] bg-[var(--color-warning-soft)] p-3 text-xs text-[#92400e]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{voiceError.message}</span>
          </div>
        )}

        <textarea
          ref={textareaRef}
          id="answer-textarea"
          rows={6}
          value={draftAnswer}
          onChange={(e) => {
            if (isListening) stopVoiceCapture();
            onChangeDraftAnswer(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
          placeholder={
            isListening
              ? 'Speak naturally—your words will appear here so you can edit before submitting…'
              : 'Speak your answer or type here—you can always edit your transcript before submitting…'
          }
          className="w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 transition focus:border-[var(--color-primary)] focus:bg-white disabled:opacity-60 sm:text-[15px]"
        />

        {isListening && interimTranscript && (
          <p
            className="rounded-xl bg-[var(--color-primary-soft)]/70 px-3.5 py-2 text-xs italic text-[var(--color-ink-muted)]"
            aria-live="polite"
          >
            Heard: &ldquo;{interimTranscript}&rdquo;
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleSkip}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink-muted)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)] disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            Skip question
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!draftAnswer.trim() || isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Thinking of next question…
              </>
            ) : (
              <>
                Submit answer
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-[var(--color-ink-muted)]">
        Browser-side voice analysis (pace, pauses, filler words, volume, pitch) arrives in Phase 3.
      </p>
    </div>
  );
}
