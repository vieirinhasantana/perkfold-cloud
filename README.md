# Perkfold Cloud

Landing page and cloud control plane for Perkfold, built with SvelteKit (Svelte 5) and TypeScript.

- Deterministic spend policy engine (runs outside the LLM)
- Bring-your-own-credentials connector vault (AES-256-GCM)
- OAuth2 login (Google, Facebook, GitHub) plus email and password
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
- Facebook: `http://localhost:5173/auth/oauth/facebook/callback`
- GitHub: `http://localhost:5173/auth/oauth/github/callback`

Unconfigured providers show as "Set in .env". `ALLOW_DEMO_LOGIN=true` enables a one-click demo sandbox (disable in production).

## Verify

```bash
npm run check && npm test && npm run build
```
