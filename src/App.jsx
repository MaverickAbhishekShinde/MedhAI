import React, { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import SetupScreen from './components/SetupScreen.jsx';
import InterviewScreen from './components/InterviewScreen.jsx';
import SessionComplete from './components/SessionComplete.jsx';
import { checkFollowUp, checkHealth, createInterviewPlan } from './lib/api.js';
import {
  loadActiveSession,
  loadPreferences,
  loadSetupDraft,
  saveActiveSession,
  savePreferences,
  saveSetupDraft,
} from './lib/storage.js';
import { stopSpeaking } from './lib/tts.js';

function toPublicQuestion(q, isFollowUp = false) {
  if (!q) return null;
  // Never expose keyPoints to the interview UI—they are kept strictly for the post-interview report.
  return {
    question: q.question,
    area: isFollowUp ? 'follow-up' : q.area,
    category: isFollowUp ? 'follow-up' : q.area,
    isCustom: Boolean(q.isCustom),
    isFollowUp,
    focusHint: q.focusHint || '',
  };
}

export default function App() {
  const [preferences, setPreferences] = useState(() => loadPreferences());
  const [draft, setDraft] = useState(() => loadSetupDraft());
  const [apiStatus, setApiStatus] = useState(null);

  // Saved session from localStorage (offered for resume on setup screen)
  const [storedSession, setStoredSession] = useState(() => loadActiveSession());
  const [screen, setScreen] = useState('setup'); // 'setup' | 'interview' | 'complete'
  const [session, setSession] = useState(null);
  const [draftAnswer, setDraftAnswer] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastFailedAction, setLastFailedAction] = useState(null);

  // Sync reduced motion attribute
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = preferences.reducedMotion ? 'true' : 'false';
    savePreferences(preferences);
  }, [preferences]);

  // Persist setup draft
  useEffect(() => {
    saveSetupDraft(draft);
  }, [draft]);

  // Check backend health once on mount
  useEffect(() => {
    checkHealth()
      .then((status) => setApiStatus(status))
      .catch(() => setApiStatus({ ok: false, configured: false, model: '' }));
  }, []);

  // Persist active interview session & current typed/spoken answer draft
  useEffect(() => {
    if (screen === 'interview' && session) {
      saveActiveSession({ ...session, draftAnswer });
    }
  }, [screen, session, draftAnswer]);

  const finishSession = (finalTurns, currentSession) => {
    const completed = {
      config: currentSession.config,
      planMeta: currentSession.planMeta || null,
      turns: finalTurns,
      mainQuestionsAsked: currentSession.currentIndex + 1,
      currentQuestion: null,
      completedAt: new Date().toISOString(),
    };
    setSession(completed);
    setDraftAnswer('');
    setStoredSession(null);
    saveActiveSession(null);
    setScreen('complete');
    stopSpeaking();
  };

  const advanceToNextPlannedQuestion = (nextTurns, currentSession) => {
    const nextIndex = currentSession.currentIndex + 1;
    const plannedQuestions = currentSession.plannedQuestions || [];
    if (nextIndex >= plannedQuestions.length) {
      finishSession(nextTurns, currentSession);
      return;
    }

    const nextSession = {
      ...currentSession,
      turns: nextTurns,
      currentIndex: nextIndex,
      mainQuestionsAsked: nextIndex + 1,
      activeFollowUp: null,
    };
    setSession(nextSession);
    setDraftAnswer('');
    setStoredSession(nextSession);
  };

  const handleStartInterview = async () => {
    const config = {
      role: draft.role.trim(),
      experienceLevel: draft.experienceLevel,
      difficulty: draft.difficulty,
      resumeText: draft.resumeText.trim(),
      jobDescription: draft.jobDescription.trim(),
      customInput: (draft.customInput || '').trim(),
      customMode: draft.customMode || 'similar',
      totalQuestions: Number(draft.totalQuestions) || 5,
    };

    setIsLoading(true);
    setError(null);
    setLastFailedAction(null);

    try {
      const plan = await createInterviewPlan(config);
      const nextSession = {
        config: {
          ...config,
          totalQuestions: plan.questions.length,
        },
        planMeta: {
          analysis: plan.analysis || '',
          areaPlan: plan.areaPlan || [],
        },
        plannedQuestions: plan.questions,
        turns: [],
        currentIndex: 0,
        mainQuestionsAsked: 1,
        activeFollowUp: null,
      };
      setSession(nextSession);
      setDraftAnswer('');
      setStoredSession(nextSession);
      setScreen('interview');
    } catch (err) {
      setError({
        code: err.code || 'ERROR',
        message: err.message || 'Could not plan your interview right now. Please try again.',
      });
      setLastFailedAction({ type: 'start' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!session || !draftAnswer.trim()) return;
    const answerText = draftAnswer.trim();
    const planned = session.plannedQuestions[session.currentIndex];
    const isFollowUp = Boolean(session.activeFollowUp);

    const newTurn = {
      question: isFollowUp ? session.activeFollowUp.question : planned.question,
      area: isFollowUp ? planned.area : planned.area,
      category: isFollowUp ? 'follow-up' : planned.area,
      isCustom: isFollowUp ? false : Boolean(planned.isCustom),
      isFollowUp,
      keyPoints: isFollowUp ? [] : planned.keyPoints || [],
      answer: answerText,
    };

    const nextTurns = [...session.turns, newTurn];

    // If this was already a follow-up, advance directly to the next planned main question.
    if (isFollowUp) {
      advanceToNextPlannedQuestion(nextTurns, session);
      return;
    }

    // Check if ONE brief follow-up would genuinely help for this answer.
    setIsLoading(true);
    setError(null);
    setLastFailedAction(null);

    try {
      const followUp = await checkFollowUp({
        config: session.config,
        mainQuestion: { area: planned.area, question: planned.question },
        answer: answerText,
      });

      if (followUp.needsFollowUp && followUp.question) {
        const nextSession = {
          ...session,
          turns: nextTurns,
          activeFollowUp: {
            question: followUp.question,
            focusHint: followUp.focusHint || '',
          },
        };
        setSession(nextSession);
        setDraftAnswer('');
        setStoredSession(nextSession);
      } else {
        advanceToNextPlannedQuestion(nextTurns, session);
      }
    } catch {
      // Never block or lose the candidate's answer if the optional follow-up check is rate-limited/busy.
      advanceToNextPlannedQuestion(nextTurns, session);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkipQuestion = () => {
    if (!session) return;
    const planned = session.plannedQuestions[session.currentIndex];
    const isFollowUp = Boolean(session.activeFollowUp);
    const newTurn = {
      question: isFollowUp ? session.activeFollowUp.question : planned.question,
      area: planned.area,
      category: isFollowUp ? 'follow-up' : planned.area,
      isCustom: isFollowUp ? false : Boolean(planned.isCustom),
      isFollowUp,
      keyPoints: isFollowUp ? [] : planned.keyPoints || [],
      answer: '',
    };
    advanceToNextPlannedQuestion([...session.turns, newTurn], session);
  };

  const handleRetry = () => {
    if (lastFailedAction?.type === 'start' || screen === 'setup') {
      handleStartInterview();
    }
  };

  const handleResumeSession = () => {
    if (!storedSession?.plannedQuestions?.length) return;
    setSession(storedSession);
    setDraftAnswer(storedSession.draftAnswer || '');
    setError(null);
    setScreen('interview');
  };

  const handleDiscardSession = () => {
    setStoredSession(null);
    saveActiveSession(null);
  };

  const handleExitToSetup = () => {
    stopSpeaking();
    if (session?.plannedQuestions?.length) {
      const saved = { ...session, draftAnswer };
      setStoredSession(saved);
      saveActiveSession(saved);
    }
    setError(null);
    setScreen('setup');
  };

  const handleStartNew = () => {
    stopSpeaking();
    setSession(null);
    setDraftAnswer('');
    setStoredSession(null);
    saveActiveSession(null);
    setError(null);
    setScreen('setup');
  };

  const currentPublicQuestion = session
    ? session.activeFollowUp
      ? toPublicQuestion(session.activeFollowUp, true)
      : toPublicQuestion(session.plannedQuestions?.[session.currentIndex], false)
    : null;

  return (
    <div className="min-h-screen bg-[var(--color-bg)]">
      <Header
        reducedMotion={preferences.reducedMotion}
        onToggleReducedMotion={() =>
          setPreferences((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion }))
        }
        apiStatus={apiStatus}
        showHomeAction={screen !== 'setup'}
        onGoHome={screen === 'interview' ? handleExitToSetup : handleStartNew}
      />

      <main>
        {screen === 'setup' && (
          <SetupScreen
            draft={draft}
            onChangeDraft={setDraft}
            onStart={handleStartInterview}
            isStarting={isLoading}
            error={error}
            onDismissError={() => setError(null)}
            resumableSession={storedSession?.plannedQuestions?.length ? storedSession : null}
            onResumeSession={handleResumeSession}
            onDiscardSession={handleDiscardSession}
          />
        )}

        {screen === 'interview' && session && currentPublicQuestion && (
          <InterviewScreen
            config={session.config}
            currentQuestion={currentPublicQuestion}
            mainQuestionsAsked={session.mainQuestionsAsked}
            draftAnswer={draftAnswer}
            onChangeDraftAnswer={setDraftAnswer}
            onSubmitAnswer={handleSubmitAnswer}
            onSkipQuestion={handleSkipQuestion}
            isLoading={isLoading}
            error={error}
            onRetry={handleRetry}
            onDismissError={() => setError(null)}
            onExit={handleExitToSetup}
          />
        )}

        {screen === 'complete' && session && (
          <SessionComplete session={session} onStartNew={handleStartNew} />
        )}
      </main>
    </div>
  );
}
