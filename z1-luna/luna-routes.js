require('dotenv').config();
const express = require('express');
const path = require('node:path');

const app = express();
const apiBase = 'https://api.liveavatar.com/v1';
const sessions = new Map();

app.use(express.json({ limit: '16kb' }));
app.use(express.static(__dirname));

async function liveAvatarRequest(endpoint, options) {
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

app.post('/api/luna/session', async (_req, res) => {
  const {
    LIVEAVATAR_API_KEY,
    LUNA_AVATAR_ID,
    LUNA_VOICE_ID,
    LUNA_CONTEXT_ID,
    LIVEAVATAR_SANDBOX = 'true',
  } = process.env;

  if (!LIVEAVATAR_API_KEY || !LUNA_AVATAR_ID || !LUNA_VOICE_ID || !LUNA_CONTEXT_ID) {
    return res.status(503).json({
      error: 'Set LIVEAVATAR_API_KEY, LUNA_AVATAR_ID, LUNA_VOICE_ID and LUNA_CONTEXT_ID in .env.',
    });
  }

  try {
    const token = await liveAvatarRequest('/sessions/token', {
      method: 'POST',
      headers: {
        'X-API-KEY': LIVEAVATAR_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        avatar_id: LUNA_AVATAR_ID,
        mode: 'FULL',
        is_sandbox: LIVEAVATAR_SANDBOX.toLowerCase() !== 'false',
        avatar_persona: {
          voice_id: LUNA_VOICE_ID,
          context_id: LUNA_CONTEXT_ID,
        },
      }),
    });
    if (!token.session_token || !token.session_id) {
      throw new Error('LiveAvatar token response is missing session credentials.');
    }

    const session = await liveAvatarRequest('/sessions/start', {
      method: 'POST',
      headers: { authorization: `Bearer ${token.session_token}` },
    });
    if (!session.livekit_url || !session.livekit_client_token) {
      throw new Error('LiveAvatar start response is missing LiveKit credentials.');
    }
    sessions.set(token.session_id, Date.now());
    res.json({
      session_id: token.session_id,
      livekit_url: session.livekit_url,
      livekit_client_token: session.livekit_client_token,
    });
  } catch (error) {
    console.error('Unable to start LiveAvatar session:', error.message, error.details ?? '');
    res.status(502).json({ error: 'Unable to start the LiveAvatar session.' });
  }
});

app.post('/api/luna/stop', async (req, res) => {
  const { session_id: sessionId } = req.body ?? {};
  if (typeof sessionId !== 'string' || !sessions.has(sessionId)) {
    return res.status(404).json({ error: 'Active session not found.' });
  }

  try {
    await liveAvatarRequest('/sessions/stop', {
      method: 'POST',
      headers: {
        'X-API-KEY': process.env.LIVEAVATAR_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ session_id: sessionId, reason: 'USER_CLOSED' }),
    });
    sessions.delete(sessionId);
    res.json({ ok: true });
  } catch (error) {
    console.error('Unable to stop LiveAvatar session:', error.message, error.details ?? '');
    res.status(502).json({ error: 'Unable to stop the LiveAvatar session.' });
  }
});

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'luna.html')));

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Z1 Luna listening on http://${host}:${port}`);
});
