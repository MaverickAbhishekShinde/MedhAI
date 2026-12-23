import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { generateStructuredJson, getGeminiConfig } from './gemini.js';
import {
  INTERVIEW_PLAN_SYSTEM_PROMPT,
  INTERVIEW_PLAN_SCHEMA,
  buildInterviewPlanPrompt,
  FOLLOW_UP_SYSTEM_PROMPT,
  FOLLOW_UP_SCHEMA,
  buildFollowUpPrompt,
} from './prompts.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const { configured, model } = getGeminiConfig();
  res.json({ ok: true, configured, model });
});

// Single Gemini call to analyse the role/context, allocate areas, and generate all questions + hidden keyPoints.
app.post('/api/interview/plan', async (req, res) => {
  try {
    const { config } = req.body || {};

    if (!config || typeof config.role !== 'string' || !config.role.trim()) {
      return res.status(400).json({
        code: 'INVALID_INPUT',
        message: 'Please enter a target role before starting the interview.',
      });
    }

    const totalQuestions = [3, 5, 8].includes(Number(config.totalQuestions))
      ? Number(config.totalQuestions)
      : 5;

    const prompt = buildInterviewPlanPrompt({ ...config, totalQuestions });
    const plan = await generateStructuredJson({
      systemInstruction: INTERVIEW_PLAN_SYSTEM_PROMPT,
      prompt,
      responseSchema: INTERVIEW_PLAN_SCHEMA,
      temperature: 0.65,
    });

    const rawQuestions = Array.isArray(plan.questions) ? plan.questions : [];
    const normalizedQuestions = rawQuestions
      .map((q) => ({
        area: String(q.area || 'Core Concepts & Fundamentals').trim(),
        isCustom: Boolean(q.isCustom),
        customOrigin: ['none', 'exact', 'similar', 'topic'].includes(q.customOrigin) ? q.customOrigin : 'none',
        skillTested: String(q.skillTested || '').trim(),
        question: String(q.question || '').trim(),
        focusHint: String(q.focusHint || '').trim(),
        keyPoints: Array.isArray(q.keyPoints)
          ? q.keyPoints.map((kp) => String(kp || '').trim()).filter(Boolean).slice(0, 6)
          : [],
      }))
      .filter((q) => q.question.length > 0)
      .slice(0, totalQuestions);

    if (normalizedQuestions.length === 0) {
      return res.status(502).json({
        code: 'EMPTY_PLAN',
        message: 'Gemini did not return any interview questions. Please retry.',
      });
    }

    return res.json({
      analysis: String(plan.analysis || '').trim(),
      areaPlan: Array.isArray(plan.areaPlan) ? plan.areaPlan : [],
      questions: normalizedQuestions,
    });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      code: error.code || 'SERVER_ERROR',
      message: error.message || 'Something went wrong while planning your interview.',
      retryAfterSeconds: error.retryAfterSeconds || null,
    });
  }
});

// Optional single follow-up check when a candidate's main answer is vague.
app.post('/api/interview/followup', async (req, res) => {
  try {
    const { config, mainQuestion, answer } = req.body || {};

    if (!config || !mainQuestion?.question || typeof answer !== 'string') {
      return res.status(400).json({
        code: 'INVALID_INPUT',
        message: 'Missing question or answer for follow-up check.',
      });
    }

    const trimmed = answer.trim();
    if (!trimmed) {
      return res.json({ needsFollowUp: false, question: '', focusHint: '' });
    }

    const result = await generateStructuredJson({
      systemInstruction: FOLLOW_UP_SYSTEM_PROMPT,
      prompt: buildFollowUpPrompt({ config, mainQuestion, answer: trimmed }),
      responseSchema: FOLLOW_UP_SCHEMA,
      temperature: 0.5,
    });

    const needsFollowUp = Boolean(result.needsFollowUp && String(result.question || '').trim());
    return res.json({
      needsFollowUp,
      question: needsFollowUp ? String(result.question).trim() : '',
      focusHint: needsFollowUp ? String(result.focusHint || '').trim() : '',
    });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      code: error.code || 'SERVER_ERROR',
      message: error.message || 'Could not check follow-up right now.',
      retryAfterSeconds: error.retryAfterSeconds || null,
    });
  }
});

app.listen(PORT, () => {
  const { configured, model, fallbackModel } = getGeminiConfig();
  console.log(
    `MedhAI API running on http://localhost:${PORT} (model: ${model}${fallbackModel ? `, fallback: ${fallbackModel}` : ''}, key configured: ${configured})`
  );
});
