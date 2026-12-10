# Perkfold Cloud

Landing page and cloud control plane for Perkfold, built with SvelteKit (Svelte 5) and TypeScript.

- Deterministic spend policy engine (runs outside the LLM)
- Bring-your-own-credentials connector vault (AES-256-GCM)
- OAuth2 login (Google, GitHub) plus our own email and password login
- Email OTP (6-digit code) required on every sign-in
- Account area with profile, password, session management and security settings
- Human approval queue, audit trail, kill switch, MCP keys
- Exports `policy.yaml` and `connectors.yaml` compatible with the open-source engine

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

## OAuth setup

Add credentials to `.env` with these redirect URIs:

- Google: `http://localhost:5173/auth/oauth/google/callback`
- GitHub: `http://localhost:5173/auth/oauth/github/callback`

Unconfigured providers show as "Set in .env". `ALLOW_DEMO_LOGIN=true` enables a one-click demo sandbox (disable in production; it bypasses email OTP).

## Email OTP

Every email/OAuth sign-in requires a 6-digit code emailed to the account. Configure SMTP in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). In development, if SMTP is not configured the code is printed to the server console so you can still complete the flow.

## Verify

```bash
npm run check && npm test && npm run build
```
