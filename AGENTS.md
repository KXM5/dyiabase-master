# AGENTS.md

Guidance for cloud agents working in this repository.

## Project

**dyia** is a Next.js 16 SaaS app for service businesses (job tracking, quotes, follow-ups, AI assistant). See `CLAUDE.md` and `SETUP.md` for architecture and external service setup.

## Cursor Cloud specific instructions

### Services

| Service | Required? | How to run |
|---------|-----------|------------|
| Next.js dev server | **Yes** | `npm run dev` → http://localhost:3000 |
| Supabase | Required for real auth/data | Cloud project (no local DB in repo) |
| Clerk | **Required** (valid keys) | Cloud; `ClerkProvider` wraps the app |
| Stripe | Required for billing E2E | Test keys OK locally |
| OpenAI / Resend / etc. | Optional | Feature-specific |

There is no Docker Compose or separate worker. One `npm run dev` process serves everything.

### First-time environment

1. `npm install`
2. Copy `.env.example` → `.env.local` and fill in **real** values (placeholder `pk_test_xxxxx` / `sk_test_xxxxx` will fail at runtime and during `npm run build`).
3. Set `DEMO_PASSWORD` for password-gated demo mode (recommended for smoke tests without signing in).

### Standard commands

```bash
npm run dev    # Development server (port 3000)
npm run lint   # ESLint (warnings only are expected today)
npm run build  # Production build (needs valid Clerk keys + required env vars)
```

### Demo mode (fastest smoke test of `/app`)

When `DEMO_PASSWORD` is set in `.env.local`:

1. Start dev server: `npm run dev`
2. Enable demo cookies (dev only): `curl -c /tmp/cookies.txt http://localhost:3000/api/test/enable-demo`
3. Open http://localhost:3000/app with those cookies (or activate via `POST /api/demo/activate` with the password).

Demo mode serves **static seeded jobs/quotes** and does not persist to Supabase. Clerk keys must still be valid because UI components call `useUser()` inside `ClerkProvider`.

### Required environment variables

Minimum set validated in `src/lib/env.ts`:

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`

Optional but useful: `DEMO_PASSWORD`, `OPENAI_API_KEY`, Stripe price IDs, `CALCULATOR_LICENSE_KEY` (for `/pricing-calculator`).

### Gotchas

- **Invalid Clerk keys**: Pages return 500 (`Publishable key not valid` or `useUser` outside `ClerkProvider`). Do not leave `.env.example` placeholders in `.env.local`.
- **No automated tests**: There is no `npm test` script or test suite in the repo; verify with lint, build, and manual/demo flows.
- **Build vs dev**: `validateEnv()` throws on missing vars in production (`NODE_ENV=production`); dev only logs warnings.
- **Stripe webhooks**: Full subscription sync needs Stripe CLI forwarding to `/api/stripe/webhook` (optional for demo UI).
- **`.env.local` is gitignored** — agents must create it locally; never commit secrets.
