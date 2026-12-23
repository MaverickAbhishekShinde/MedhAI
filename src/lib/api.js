export class ApiError extends Error {
  constructor(message, { status = 500, code = 'ERROR', retryAfterSeconds = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function postJson(url, body, fallbackMessage) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the MedhAI server. Make sure the backend is running—your answers are saved.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = {};
  }

  if (!res.ok) {
    throw new ApiError(payload.message || fallbackMessage, {
      status: res.status,
      code: payload.code || 'API_ERROR',
      retryAfterSeconds: payload.retryAfterSeconds || null,
    });
  }

  return payload;
}

export async function checkHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new ApiError('Could not connect to the MedhAI backend server.', { status: res.status });
  }
  return res.json();
}

export async function createInterviewPlan(config) {
  return postJson(
    '/api/interview/plan',
    { config },
    'Something went wrong while planning your interview. Please try again.'
  );
}

export async function checkFollowUp({ config, mainQuestion, answer }) {
  return postJson(
    '/api/interview/followup',
    { config, mainQuestion, answer },
    'Could not check for a follow-up right now. Your answer is saved.'
  );
}
