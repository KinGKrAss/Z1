require('dotenv').config();
const express = require('express');
const fs = require('node:fs/promises');
const { readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const apiBase = 'https://api.liveavatar.com/v1';
const defaultStorePath = path.join(os.homedir(), '.local', 'share', 'z1-luna', 'sessions.json');
const dashboardHtml = readFileSync(path.join(__dirname, 'luna.html'), 'utf8');
const rateLimitWindowMs = 60_000;
const maxRequestsPerWindow = 120;
const maxRateLimitClients = 4096;

async function requestLiveAvatar(endpoint, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiBase}${endpoint}`, {
      ...options,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(`LiveAvatar API returned ${response.status}`);
      error.status = response.status;
      error.details = payload;
      throw error;
    }
    return payload?.data ?? payload;
  } finally {
    clearTimeout(timeout);
  }
}

function createApp({
  apiRequest = requestLiveAvatar,
  sessionStorePath = process.env.LUNA_SESSION_STORE_PATH || defaultStorePath,
  env = process.env,
} = {}) {
  const app = express();
  let writeQueue = Promise.resolve();
  const rateLimitClients = new Map();
  let requestCount = 0;

  app.use(express.json({ limit: '16kb' }));
  app.use((req, res, next) => {
    const now = Date.now();
    if (++requestCount % 100 === 0) {
      for (const [client, bucket] of rateLimitClients) {
        if (bucket.resetAt <= now) rateLimitClients.delete(client);
      }
    }

    const client = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = rateLimitClients.get(client);
    if (!bucket || bucket.resetAt <= now) {
      if (rateLimitClients.size >= maxRateLimitClients) {
        res.set('Retry-After', String(Math.ceil(rateLimitWindowMs / 1000)));
        return res.status(429).json({ error: 'too_many_requests' });
      }
      bucket = { count: 0, resetAt: now + rateLimitWindowMs };
      rateLimitClients.set(client, bucket);
    }
    if (bucket.count >= maxRequestsPerWindow) {
      res.set('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'too_many_requests' });
    }
    bucket.count += 1;
    next();
  });
  app.use('/assets', express.static(path.join(__dirname, 'assets'), { dotfiles: 'deny', index: false }));

  async function readSessions() {
    try {
      const stored = JSON.parse(await fs.readFile(sessionStorePath, 'utf8'));
      if (!Array.isArray(stored)) throw new Error('Session store must contain a JSON array.');
      return stored.filter(
        (session) =>
          session &&
          typeof session.session_id === 'string' &&
          typeof session.created_at === 'string'
      );
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  function updateSessions(update) {
    const operation = writeQueue.then(async () => {
      const current = await readSessions();
      const next = update(current);
      await fs.mkdir(path.dirname(sessionStorePath), { recursive: true, mode: 0o700 });
      const temporaryPath = `${sessionStorePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(temporaryPath, JSON.stringify(next), { mode: 0o600 });
      await fs.rename(temporaryPath, sessionStorePath);
      return next;
    });
    writeQueue = operation.catch(() => {});
    return operation;
  }

  async function stopLiveAvatarSession(sessionId) {
    try {
      await apiRequest('/sessions/stop', {
        method: 'POST',
        headers: {
          'X-API-KEY': env.LIVEAVATAR_API_KEY,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ session_id: sessionId, reason: 'USER_CLOSED' }),
      });
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    await updateSessions((sessions) =>
      sessions.filter((session) => session.session_id !== sessionId)
    );
  }

  app.get('/api/luna/sessions', async (_req, res) => {
    try {
      res.json({ sessions: await readSessions() });
    } catch (error) {
      console.error('Unable to read saved LiveAvatar sessions:', error.message);
      res.status(500).json({ error: 'Unable to read saved LiveAvatar sessions.' });
    }
  });

  app.post('/api/luna/session', async (_req, res) => {
    const {
      LIVEAVATAR_API_KEY,
      LUNA_AVATAR_ID,
      LUNA_VOICE_ID,
      LUNA_CONTEXT_ID,
      LIVEAVATAR_SANDBOX = 'true',
    } = env;

    if (!LIVEAVATAR_API_KEY || !LUNA_AVATAR_ID || !LUNA_VOICE_ID || !LUNA_CONTEXT_ID) {
      return res.status(503).json({
        error: 'Set LIVEAVATAR_API_KEY, LUNA_AVATAR_ID, LUNA_VOICE_ID and LUNA_CONTEXT_ID in .env.',
      });
    }

    let sessionId;
    try {
      const token = await apiRequest('/sessions/token', {
        method: 'POST',
        headers: {
          'X-API-KEY': LIVEAVATAR_API_KEY,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          avatar_id: LUNA_AVATAR_ID,
          mode: 'FULL',
          is_sandbox: String(LIVEAVATAR_SANDBOX).toLowerCase() !== 'false',
          avatar_persona: {
            voice_id: LUNA_VOICE_ID,
            context_id: LUNA_CONTEXT_ID,
          },
        }),
      });
      if (!token.session_token || !token.session_id) {
        throw new Error('LiveAvatar token response is missing session credentials.');
      }

      sessionId = token.session_id;
      await updateSessions((sessions) => [
        ...sessions.filter((session) => session.session_id !== sessionId),
        { session_id: sessionId, created_at: new Date().toISOString() },
      ]);

      const session = await apiRequest('/sessions/start', {
        method: 'POST',
        headers: { authorization: `Bearer ${token.session_token}` },
      });
      if (!session.livekit_url || !session.livekit_client_token) {
        throw new Error('LiveAvatar start response is missing LiveKit credentials.');
      }

      res.json({
        session_id: sessionId,
        livekit_url: session.livekit_url,
        livekit_client_token: session.livekit_client_token,
      });
    } catch (error) {
      console.error('Unable to start LiveAvatar session:', error.message, error.details ?? '');
      let cleanupFailed = false;
      if (sessionId) {
        try {
          await stopLiveAvatarSession(sessionId);
        } catch (cleanupError) {
          cleanupFailed = true;
          console.error('Unable to clean up failed LiveAvatar session:', cleanupError.message);
        }
      }
      res.status(502).json({
        error: 'Unable to start the LiveAvatar session.',
        ...(cleanupFailed ? { session_id: sessionId } : {}),
      });
    }
  });

  app.post('/api/luna/stop', async (req, res) => {
    const { session_id: sessionId } = req.body ?? {};
    if (typeof sessionId !== 'string') {
      return res.status(400).json({ error: 'session_id is required.' });
    }
    if (!env.LIVEAVATAR_API_KEY) {
      return res.status(503).json({ error: 'LIVEAVATAR_API_KEY is not configured.' });
    }

    try {
      const sessions = await readSessions();
      if (!sessions.some((session) => session.session_id === sessionId)) {
        return res.status(404).json({ error: 'Saved session not found.' });
      }
      await stopLiveAvatarSession(sessionId);
      res.json({ ok: true });
    } catch (error) {
      console.error('Unable to stop LiveAvatar session:', error.message, error.details ?? '');
      res.status(502).json({ error: 'Unable to stop the LiveAvatar session.' });
    }
  });

  app.get('/', (_req, res) => res.type('html').send(dashboardHtml));
  return app;
}

if (require.main === module) {
  const app = createApp();
  const port = Number(process.env.PORT || 3002);
  const host = process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => {
    console.log(`Z1 Luna listening on http://${host}:${port}`);
  });
}

module.exports = { createApp };
