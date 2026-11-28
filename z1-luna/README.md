# Z1 Luna LiveAvatar

This is a small standalone Express service for a LiveAvatar FULL-mode session.
The LiveAvatar API key stays on the server. The browser only receives the
LiveKit URL, a short-lived client token, and the session ID needed to stop its
own session.

## Setup

1. From the repository root, run `cd z1-luna`.
2. Run `cp .env.example .env` and set
   `LIVEAVATAR_API_KEY`, `LUNA_AVATAR_ID`, `LUNA_VOICE_ID`, and
   `LUNA_CONTEXT_ID` from your LiveAvatar account.
3. Add Luna's approved portrait as `assets/luna.png`.
4. Run `npm install` and `npm start`, then open `http://127.0.0.1:3002`.

The service defaults to listening on localhost. If you expose it beyond
localhost, put it behind HTTPS and an authenticated reverse proxy. Do not
commit `.env` or real credentials. `LIVEAVATAR_SANDBOX` defaults to `true`;
set it to `false` only when ready for a production session.

Luna must already exist in LiveAvatar with the selected avatar, voice, and
context IDs. The Gemini API key is not used by this integration; FULL-mode
conversation behavior is configured in the selected LiveAvatar context.
