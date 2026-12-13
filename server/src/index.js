import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';
import { COURSE_INFO, GRADED_ITEMS } from './grading.js';
import { STUDENTS, toListStudent, computeCourseOverview } from './data.js';
import { handleAskClass } from './chat.js';

dotenv.config();

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

// Server-side chaos configuration (controllable via env, query param, or debug endpoint)
const serverState = {
  failureMode: process.env.FAILURE_MODE === 'high' ? 'high' : 'normal',
  normalFailureRate: Number(process.env.NORMAL_FAILURE_RATE ?? 0.1),
  highFailureRate: Number(process.env.HIGH_FAILURE_RATE ?? 0.7),
  studentDetailDelayMs: Number(process.env.STUDENT_DETAIL_DELAY_MS ?? 5000),
  requestCount: 0,
  simulatedFailures: 0,
};

function getEffectiveFailureRate(req) {
  const queryFail = req.query.fail || req.query.failureMode;
  if (queryFail === 'none' || queryFail === '0') return 0;
  if (queryFail === 'high') return serverState.highFailureRate;
  if (queryFail === 'always' || queryFail === '1') return 1;
  if (req.query.failRate !== undefined) {
    const parsed = Number(req.query.failRate);
    if (!Number.isNaN(parsed)) return Math.max(0, Math.min(1, parsed));
  }
  return serverState.failureMode === 'high'
    ? serverState.highFailureRate
    : serverState.normalFailureRate;
}

function maybeSimulateFailure(req, res, next) {
  // Never fail health/config endpoints so testing & status checks stay reliable
  if (req.path === '/api/health' || req.path.startsWith('/api/debug')) {
    return next();
  }

  serverState.requestCount += 1;
  const rate = getEffectiveFailureRate(req);
  if (Math.random() < rate) {
    serverState.simulatedFailures += 1;
    return res.status(503).json({
      error: 'SERVICE_UNAVAILABLE',
      message:
        serverState.failureMode === 'high' || req.query.fail === 'high'
          ? 'Simulated poor network / upstream timeout (high failure mode).'
          : 'Simulated transient server error (10% baseline failure).',
      failureMode: serverState.failureMode,
      failureRate: rate,
    });
  }
  return next();
}

app.use(maybeSimulateFailure);

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    course: COURSE_INFO.code,
    failureMode: serverState.failureMode,
    effectiveFailureRate:
      serverState.failureMode === 'high'
        ? serverState.highFailureRate
        : serverState.normalFailureRate,
    studentDetailDelayMs: serverState.studentDetailDelayMs,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    stats: {
      requestCount: serverState.requestCount,
      simulatedFailures: serverState.simulatedFailures,
    },
  });
});

// Toggle or inspect server failure switch
app.get('/api/debug/failure-mode', (req, res) => {
  res.json({
    failureMode: serverState.failureMode,
    normalFailureRate: serverState.normalFailureRate,
    highFailureRate: serverState.highFailureRate,
    requestCount: serverState.requestCount,
    simulatedFailures: serverState.simulatedFailures,
  });
});

app.post('/api/debug/failure-mode', (req, res) => {
  const { mode } = req.body || {};
  if (mode !== 'normal' && mode !== 'high') {
    return res.status(400).json({ error: 'mode must be "normal" or "high"' });
  }
  serverState.failureMode = mode;
  return res.json({
    failureMode: serverState.failureMode,
    effectiveFailureRate:
      mode === 'high' ? serverState.highFailureRate : serverState.normalFailureRate,
  });
});

// Course overview across all 45 students
app.get('/api/overview', (req, res) => {
  const overview = computeCourseOverview(STUDENTS, GRADED_ITEMS);
  res.json({
    course: COURSE_INFO,
    items: GRADED_ITEMS,
    overview,
    generatedAt: new Date().toISOString(),
  });
});

// Paginated students endpoint: strictly 20 per page by default
app.get('/api/students', (req, res) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = 20;
  const search = String(req.query.search || '').trim().toLowerCase();

  let filtered = STUDENTS;
  if (search) {
    filtered = STUDENTS.filter(
      (s) =>
        s.name.toLowerCase().includes(search) ||
        s.studentNumber.toLowerCase().includes(search)
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map(toListStudent);

  res.json({
    page,
    limit,
    total,
    totalPages,
    hasMore: page < totalPages,
    items: GRADED_ITEMS,
    students: items,
  });
});

// Single student detail endpoint: ~5 second simulated latency
app.get('/api/students/:id', async (req, res) => {
  const student = STUDENTS.find(
    (s) => s.id === req.params.id || s.studentNumber.toLowerCase() === req.params.id.toLowerCase()
  );
  if (!student) {
    return res.status(404).json({ error: 'Student not found' });
  }

  const delayMs =
    req.query.fast === '1' ? 0 : serverState.studentDetailDelayMs;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return res.json({
    course: COURSE_INFO,
    items: GRADED_ITEMS,
    student,
  });
});

// Ask the class (Gemini API with tool calling + refusals)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const result = await handleAskClass({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
    });

    return res.json(result);
  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({
      error: 'CHAT_ERROR',
      message: err?.message || 'Failed to process Ask the Class request.',
    });
  }
});

  return app;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const PORT = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(PORT, () => {
    console.log(
      `Scholera Course API listening on http://localhost:${PORT} (failureMode=${process.env.FAILURE_MODE === 'high' ? 'high' : 'normal'})`
    );
  });
}
