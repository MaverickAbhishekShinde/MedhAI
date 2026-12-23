const KEYS = {
  SETUP_DRAFT: 'medhai.setupDraft.v1',
  ACTIVE_SESSION: 'medhai.activeSession.v1',
  PREFERENCES: 'medhai.preferences.v1',
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

function safeRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function loadPreferences() {
  return safeRead(KEYS.PREFERENCES, {
    reducedMotion: false,
  });
}

export function savePreferences(prefs) {
  safeWrite(KEYS.PREFERENCES, prefs);
}

export function loadSetupDraft() {
  const raw = safeRead(KEYS.SETUP_DRAFT, {});
  const migratedCustomInput =
    typeof raw.customInput === 'string'
      ? raw.customInput
      : Array.isArray(raw.customQuestions)
        ? raw.customQuestions.filter(Boolean).join('\n')
        : '';

  return {
    role: raw.role || '',
    experienceLevel: raw.experienceLevel || 'Mid-level (2–5 yrs)',
    difficulty: raw.difficulty || 'Medium',
    resumeText: raw.resumeText || '',
    resumeFileName: raw.resumeFileName || '',
    jobDescription: raw.jobDescription || '',
    customInput: migratedCustomInput,
    customMode: ['exact', 'similar', 'both'].includes(raw.customMode) ? raw.customMode : 'similar',
    totalQuestions: [3, 5, 8].includes(Number(raw.totalQuestions)) ? Number(raw.totalQuestions) : 5,
  };
}

export function saveSetupDraft(draft) {
  safeWrite(KEYS.SETUP_DRAFT, draft);
}

export function loadActiveSession() {
  return safeRead(KEYS.ACTIVE_SESSION, null);
}

export function saveActiveSession(session) {
  if (!session) {
    safeRemove(KEYS.ACTIVE_SESSION);
    return;
  }
  safeWrite(KEYS.ACTIVE_SESSION, session);
}
