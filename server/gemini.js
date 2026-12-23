import { GoogleGenAI } from '@google/genai';

export function getGeminiConfig() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  const fallbackModel = (process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite').trim();
  return {
    apiKey,
    model,
    fallbackModel: fallbackModel && fallbackModel !== model ? fallbackModel : '',
    configured: Boolean(apiKey && apiKey !== 'your_gemini_api_key_here'),
  };
}

function createApiError(status, code, message, retryAfterSeconds) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (retryAfterSeconds) err.retryAfterSeconds = retryAfterSeconds;
  return err;
}

function parseJsonResponse(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    throw createApiError(502, 'EMPTY_RESPONSE', 'Gemini returned an empty response. Please try again.');
  }
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw createApiError(502, 'INVALID_JSON', 'Could not parse the AI response. Please retry—your answer is safe.');
  }
}

function sanitizeErrorMessage(raw) {
  return String(raw || '')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED]')
    .slice(0, 300);
}

function mapGeminiError(error) {
  const status = error?.status || error?.statusCode || error?.error?.code || 500;
  const rawMessage = error?.message || error?.error?.message || String(error || '');
  const safeMessage = sanitizeErrorMessage(rawMessage);
  const msg = safeMessage.toLowerCase();
  const { model } = getGeminiConfig();

  console.error('[Gemini API error]', { status, model, message: safeMessage });

  if (status === 429 || msg.includes('429') || msg.includes('rate limit') || msg.includes('quota') || msg.includes('resource_exhausted')) {
    return createApiError(
      429,
      'RATE_LIMITED',
      'We hit the Gemini free-tier rate limit for a moment. Your answers are saved—wait a few seconds and click Retry.',
      15
    );
  }
  if (status === 401 || status === 403 || msg.includes('api key') || msg.includes('api_key_invalid') || msg.includes('permission_denied')) {
    return createApiError(
      503,
      'AUTH_ERROR',
      'Your Gemini API key appears invalid or lacks permission. Double-check GEMINI_API_KEY in .env and restart the server.'
    );
  }
  if (status === 404 || msg.includes('not found') || msg.includes('is not supported')) {
    return createApiError(
      503,
      'MODEL_NOT_FOUND',
      `Model "${model}" was not found or is unavailable for your key. Update GEMINI_MODEL in .env and restart the server.`
    );
  }
  if (status === 503 || msg.includes('overloaded') || msg.includes('unavailable')) {
    return createApiError(
      503,
      'MODEL_BUSY',
      `Gemini ("${model}") is temporarily busy. Your answers are saved—please wait a few seconds and click Retry.`
    );
  }
  if (msg.includes('fetch failed') || msg.includes('enotfound') || msg.includes('econnreset') || msg.includes('etimedout')) {
    return createApiError(
      502,
      'NETWORK_ERROR',
      'The backend could not connect to Google Gemini (network error). Check your internet connection and click Retry.'
    );
  }
  return createApiError(
    502,
    'UPSTREAM_ERROR',
    `Could not reach Gemini right now (${safeMessage || 'unknown error'}). Your answers are safe—please try again.`
  );
}

function isTransientUnavailable(error) {
  const status = error?.status || error?.statusCode || error?.error?.code;
  const msg = String(error?.message || error?.error?.message || '').toLowerCase();
  return status === 503 || msg.includes('unavailable') || msg.includes('high demand') || msg.includes('overloaded');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callModel(ai, model, { systemInstruction, prompt, responseSchema, temperature }) {
  const config = {
    temperature,
    responseMimeType: 'application/json',
    responseJsonSchema: responseSchema,
  };
  if (systemInstruction) {
    config.systemInstruction = systemInstruction;
  }
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config,
  });
  return parseJsonResponse(response.text);
}

export async function generateStructuredJson({ systemInstruction, prompt, responseSchema, temperature = 0.7 }) {
  const { apiKey, model, fallbackModel, configured } = getGeminiConfig();
  if (!configured) {
    throw createApiError(
      503,
      'NOT_CONFIGURED',
      'GEMINI_API_KEY is missing in .env. Add your Google AI Studio key, save .env, and try again.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const maxAttempts = 2;

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await callModel(ai, model, { systemInstruction, prompt, responseSchema, temperature });
    } catch (err) {
      if (err.code && err.status) throw err;
      lastError = err;
      if (isTransientUnavailable(err) && attempt < maxAttempts) {
        await sleep(900 * attempt);
        continue;
      }
      break;
    }
  }

  // If the primary model is experiencing high demand and a fallback is configured, try it once.
  if (fallbackModel && isTransientUnavailable(lastError)) {
    try {
      console.warn(`[Gemini] "${model}" is busy (503). Falling back to "${fallbackModel}".`);
      return await callModel(ai, fallbackModel, { systemInstruction, prompt, responseSchema, temperature });
    } catch (fallbackErr) {
      if (fallbackErr.code && fallbackErr.status) throw fallbackErr;
      lastError = fallbackErr;
    }
  }

  throw mapGeminiError(lastError);
}
