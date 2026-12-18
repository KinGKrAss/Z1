const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const test = require('node:test');
const { createApp } = require('../luna-routes');

const config = {
  LIVEAVATAR_API_KEY: 'test-key',
  LUNA_AVATAR_ID: 'avatar-id',
  LUNA_VOICE_ID: 'voice-id',
  LUNA_CONTEXT_ID: 'context-id',
};

async function setup(t, apiRequest, env = config) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'z1-luna-test-'));
  const sessionStorePath = path.join(directory, 'sessions.json');
  const server = createApp({ apiRequest, env, sessionStorePath }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    await fs.rm(directory, { recursive: true, force: true });
  });
  return `http://127.0.0.1:${server.address().port}`;
}

function fakeApi(calls, overrides = {}) {
  return async (endpoint, options) => {
    calls.push({ endpoint, options });
    if (overrides[endpoint]) return overrides[endpoint]();
    if (endpoint === '/sessions/token') {
      return { session_id: 'session-1', session_token: 'secret-session-token' };
    }
    if (endpoint === '/sessions/start') {
      return { livekit_url: 'wss://livekit.example', livekit_client_token: 'client-token' };
    }
    return { ok: true };
  };
}

test('rejects session creation when credentials are missing', async (t) => {
  const origin = await setup(t, fakeApi([]), {});
  const response = await fetch(`${origin}/api/luna/session`, { method: 'POST' });
  assert.equal(response.status, 503);
});

test('serves the dashboard without exposing application source files', async (t) => {
  const origin = await setup(t, fakeApi([]));
  const dashboard = await fetch(`${origin}/`);
  assert.equal(dashboard.status, 200);
  assert.match(await dashboard.text(), /<h1>Luna<\/h1>/);

  const source = await fetch(`${origin}/luna-routes.js`);
  assert.equal(source.status, 404);
});

test('rate limits repeated requests', async (t) => {
  const origin = await setup(t, fakeApi([]));
  let limitedResponse;
  for (let request = 0; request <= 120; request += 1) {
    const response = await fetch(`${origin}/api/luna/sessions`);
    if (request < 120) {
      assert.equal(response.status, 200);
    } else {
      limitedResponse = response;
    }
  }
  assert.equal(limitedResponse.status, 429);
  assert.equal(limitedResponse.headers.get('retry-after'), '60');
});

test('persists sessions before start and lists them after creation', async (t) => {
  const calls = [];
  const origin = await setup(t, fakeApi(calls));
  const response = await fetch(`${origin}/api/luna/session`, { method: 'POST' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    session_id: 'session-1',
    livekit_url: 'wss://livekit.example',
    livekit_client_token: 'client-token',
  });
  const listed = await fetch(`${origin}/api/luna/sessions`);
  const saved = await listed.json();
  assert.equal(saved.sessions.length, 1);
  assert.equal(saved.sessions[0].session_id, 'session-1');
  assert.ok(Number.isFinite(Date.parse(saved.sessions[0].created_at)));
  assert.equal(calls[0].endpoint, '/sessions/token');
  assert.equal(calls[1].endpoint, '/sessions/start');
});

test('stops a saved session and removes it from the registry', async (t) => {
  const calls = [];
  const origin = await setup(t, fakeApi(calls));
  await fetch(`${origin}/api/luna/session`, { method: 'POST' });
  const response = await fetch(`${origin}/api/luna/stop`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ session_id: 'session-1' }),
  });
  assert.equal(response.status, 200);
  const stopCall = calls.find((call) => call.endpoint === '/sessions/stop');
  assert.equal(stopCall.options.headers['X-API-KEY'], 'test-key');
  assert.deepEqual(JSON.parse(stopCall.options.body), {
    session_id: 'session-1',
    reason: 'USER_CLOSED',
  });
  assert.deepEqual(await (await fetch(`${origin}/api/luna/sessions`)).json(), { sessions: [] });
});

test('cleans up a token when LiveAvatar fails to start the session', async (t) => {
  const calls = [];
  const apiRequest = fakeApi(calls, {
    '/sessions/start': () => {
      throw new Error('start failed');
    },
  });
  const origin = await setup(t, apiRequest);
  const response = await fetch(`${origin}/api/luna/session`, { method: 'POST' });
  assert.equal(response.status, 502);
  assert.deepEqual(calls.map((call) => call.endpoint), [
    '/sessions/token',
    '/sessions/start',
    '/sessions/stop',
  ]);
  assert.deepEqual(await (await fetch(`${origin}/api/luna/sessions`)).json(), { sessions: [] });
});

test('retains failed cleanup for recovery and allows a later stop retry', async (t) => {
  const calls = [];
  let stopAttempts = 0;
  const apiRequest = fakeApi(calls, {
    '/sessions/start': () => {
      throw new Error('start failed');
    },
    '/sessions/stop': () => {
      stopAttempts += 1;
      if (stopAttempts === 1) {
        const error = new Error('temporary stop failure');
        error.status = 502;
        throw error;
      }
      return { ok: true };
    },
  });
  const origin = await setup(t, apiRequest);
  const startResponse = await fetch(`${origin}/api/luna/session`, { method: 'POST' });
  assert.equal((await startResponse.json()).session_id, 'session-1');
  assert.deepEqual((await (await fetch(`${origin}/api/luna/sessions`)).json()).sessions.map(
    (session) => session.session_id
  ), ['session-1']);
  const stopResponse = await fetch(`${origin}/api/luna/stop`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ session_id: 'session-1' }),
  });
  assert.equal(stopResponse.status, 200);
  assert.deepEqual(await (await fetch(`${origin}/api/luna/sessions`)).json(), { sessions: [] });
});
