# Pocket Roast AI

> **“Your spending habits deserve a reality check.”**

Pocket Roast AI is a full-stack AI-powered student expense companion built for the **North Bengal AI Hackathon 2026**. Students describe what they spent in natural language (English, Hinglish, Bengali script or Roman Bengali) and the app extracts the expense, saves it automatically, delivers a funny personalised roast, and gives exactly **one** realistic saving tip. An allowance dashboard, guest mode, original anime-inspired mentors and an optional original music player round out the product.

The roast is the hook. The reliable expense tracking is the product.

---

## 1. What is implemented

- **Landing page** with an original, lazily-loaded 3D piggy-bank scene (React Three Fiber / Three.js) and a static SVG fallback for mobile, reduced-motion and unsupported devices. Sections: hero, how it works, sample roast, features, about, footer.
- **Guest Mode** – one click from the landing page. Expenses and allowance are stored in versioned `localStorage` (`pocket-roast:guest-data`, version `1`), support full CRUD, dashboard calculations and AI roasts, and are never uploaded silently. After login/signup the user is offered an import into their account.
- **Supabase Auth** – email signup, login, logout, forgot password, password reset, persistent sessions. No social login. Sign-in is optional in the UI when Supabase env vars are absent (guest mode still works).
- **Chat interface** – natural-language expense entry, typing indicator, retries, auto-scroll, language selector (Auto / Hinglish / বাংলা / Roman Bengali), roast intensity selector (Friendly / Savage / Ultra Savage), quick-add manual form, clearly labelled mock mode.
- **Gemini integration** (server-side only, official `@google/genai` SDK) – structured JSON output validated with Zod, automatic language/script detection and preservation, clarification requests instead of invented amounts, Asia/Kolkata date resolution, exactly one saving tip per expense, safe personality guardrails.
- **Automatic expense saving** – signed-in users are persisted by the server after validation; guests receive the validated structure and save it locally. Optimistic UI is not used, and a save is never reported before it succeeds. Request idempotency prevents duplicates from retries, double clicks and concurrent requests.
- **Expense management** – create, list, edit (amount, description, category, date) and delete with a confirmation dialog. Dashboard balances recalculate immediately.
- **Allowance management** – daily, weekly, monthly or custom date-range pocket money with IST period boundaries. Unconfigured and inactive periods are handled explicitly.
- **Dashboard** – Total Pocket Money, Total Spent, Remaining Balance cards plus expense history. No charts or gamification.
- **Anime Mentor system** – five original anime-inspired mentors with code-drawn SVG avatars and original English dialogue for seven situations. Advice is independent of the expense-recording workflow.
- **Interactive financial mentor** – a signed-in, one-choice-at-a-time check-in uses the user's allowance and summarized spending categories to build a small weekly action plan. It uses Grok through the server-side `GROK_API_KEY`; without that key the clearly labelled deterministic demo is available.
- **Music player** – optional, starts disabled, never autoplays. Play/pause, mute, volume, current mood, enable/disable, context-dependent mood selection and an audio manifest documenting licence/provenance. Four original procedurally-generated instrumental loops ship with the app.
- **Confetti** – only for meaningful positive moments: completed allowance setup, savings milestones and guest-data import.
- **Security** – Helmet, strict CORS allow-list, 32 kB JSON limit, global and stricter guest-AI rate limits, Zod validation, safe error envelope with request ids, Supabase JWT verification, request-scoped Supabase clients carrying the user's JWT, RLS on both tables, no service-role key anywhere in the repo.
- **Tests** – 79 tests across shared contracts, API (Supertest) and web (Vitest + React Testing Library), plus typecheck, ESLint and production builds.

---

## 2. Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, Motion for React, React Router 6, TanStack Query 5, React Three Fiber 8, Three.js, canvas-confetti, Lucide React |
| Backend | Node.js 22 LTS, Express 4, TypeScript, Zod, tsx, Helmet, CORS, express-rate-limit |
| Database & Auth | Supabase PostgreSQL, Supabase Auth, Row Level Security, `@supabase/supabase-js` |
| AI | Google Gemini via official `@google/genai` SDK, structured JSON output, default model `gemini-3.5-flash-lite` (configurable) |
| Tests & tooling | Vitest, React Testing Library, Supertest, ESLint 9, npm workspaces |

Node.js **22 LTS** (declared minimum `>=20.19.0`) is used for development and builds. The default Gemini model was checked against the official model list (December 2026): `gemini-2.5-flash` is deprecated and auto-routed, so the app defaults to the stable, cost-effective `gemini-3.5-flash-lite`. Change it with `GEMINI_MODEL`.

---

## 3. Project structure

```text
.
├── apps/
│   ├── api/                       # Express REST API (TypeScript, ESM)
│   │   ├── src/
│   │   │   ├── config/            # Environment loading + validation
│   │   │   ├── controllers/       # Thin HTTP adapters
│   │   │   ├── database/          # DataStore types, Supabase repositories, in-memory test store
│   │   │   ├── middleware/        # Auth, validation, errors, rate limits, request ids
│   │   │   ├── routes/            # Router factories
│   │   │   ├── services/
│   │   │   │   ├── ai/            # AiProvider, GeminiService, MockAiProvider, prompts, orchestration
│   │   │   │   ├── allowances/    # Allowance + dashboard summary + guest import
│   │   │   │   └── expenses/      # Expense CRUD service
│   │   │   ├── types/             # Express request augmentation
│   │   │   ├── utils/             # AppError, idempotency store, async helpers
│   │   │   ├── app.ts             # createApp(deps) — dependency-injected for tests
│   │   │   └── server.ts          # Entrypoint
│   │   └── tests/                 # API + security + RLS contract tests
│   └── web/                       # React SPA
│       ├── public/audio/          # Original generated music loops
│       ├── src/
│       │   ├── components/        # ui, layout, landing, chat, dashboard, auth
│       │   ├── contexts/          # Auth, Toast, Music
│       │   ├── hooks/             # Unified finance queries/actions (auth vs guest)
│       │   ├── lib/               # api client, env, supabase, format, confetti, manifest
│       │   ├── pages/             # Landing, auth pages, Chat, Dashboard, 404
│       │   ├── services/          # Typed REST wrappers (financeService)
│       │   ├── store/             # Versioned guest localStorage store
│       │   ├── styles/            # Tailwind layers + design tokens
│       │   ├── types/             # Web types (shared re-exports + chat view models)
│       │   └── test/              # Vitest + RTL tests
│       └── vite.config.ts
├── packages/shared/               # @pocket-roast/shared — Zod schemas, types, constants, date/allowance/language utils
├── supabase/migrations/0001_init.sql
├── scripts/generate_audio.py      # Deterministic synthesis of the original music loops
├── docs/                          # Architecture, AI, security and music asset decisions
├── AGENTS.md                      # Persistent project instructions for coding agents
└── package.json                   # npm workspaces + root scripts
```

Business logic lives in services/controllers (API) and hooks/services/store (web); UI components stay presentational. Shared Zod schemas and inferred types are the single contract between frontend and backend.

---

## 4. Prerequisites

- **Node.js 22 LTS** and npm 10+ (engines: `node >= 20.19.0`).
- A **Supabase** project (free tier is enough) with Email auth enabled.
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey).
- Optional: Supabase CLI (`npm i -g supabase`) or the Supabase SQL editor.

> The app runs without any credentials in **Guest Mode + clearly labelled demo AI** (`MOCK_AI=true`). Nothing is faked silently.

---

## 5. Installation

```bash
git clone <your-repo-url> pocket-roast-ai
cd pocket-roast-ai
npm install          # installs all workspaces and builds packages/shared
```

`postinstall` builds `@pocket-roast/shared` into `packages/shared/dist` for Node ESM consumers. Rebuild it with `npm run build -w @pocket-roast/shared` after editing shared contracts.

---

## 6. Environment configuration

Copy the examples and fill in values. **Never commit real credentials** — `.env` files are git-ignored.

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

### Backend — `apps/api/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | no | API port, default `4000` |
| `NODE_ENV` | no | `development` \| `test` \| `production` |
| `CLIENT_ORIGIN` | recommended | Comma-separated CORS allow-list, e.g. `http://localhost:5173,http://localhost:4173` |
| `SUPABASE_URL` | for auth | Project URL, e.g. `https://<ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | for auth | Supabase **publishable** key (`sb_publishable_…`; legacy anon JWT also works). Never the secret/service-role key. |
| `GEMINI_API_KEY` | for real AI | Server-side Gemini API key |
| `GEMINI_MODEL` | no | Default `gemini-3.5-flash-lite` |
| `GROK_API_KEY` | for interactive financial mentor | Server-side xAI Grok API key; never expose it in frontend variables |
| `GROK_MODEL` | no | Default `grok-3-mini` |
| `MOCK_AI` | no | `true` enables the offline demo engine. Every response is labelled `source: "mock"` and shown as “Demo AI (mock) — not Gemini”. |

### Frontend — `apps/web/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | recommended | API base URL, default `http://localhost:4000` (`VITE_API_URL` is accepted as a fallback) |
| `VITE_SUPABASE_URL` | for auth | Same project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | for auth | Same publishable key. RLS protects all table access. |

Startup behaviour when a credential is missing:

- **No Gemini key and `MOCK_AI=false`** → server boots, `/api/health` reports `ai.mode: "unconfigured"`, AI routes return `503 AI_NOT_CONFIGURED` and the chat shows a clear banner. Guest mode, manual expenses, allowance and dashboard still work.
- **No Supabase env** → server boots, auth routes return `503 AUTH_NOT_CONFIGURED` if a token is sent; web auth pages show a setup notice; guest mode works fully. In **Guest Mode + MOCK_AI**, the entire product is explorable without any account or external service.
- **`MOCK_AI=true`** → deterministic heuristic extraction, language detection, roasts and tips from `apps/api/src/services/ai/mock.ts`. Labels are never hidden.

---

## 7. Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Project Settings → API**: copy the Project URL and the publishable key into both `.env` files. Do **not** copy the secret/service-role key.
3. **Authentication → Providers → Email**: ensure Email is enabled. For a hackathon demo you may disable “Confirm email” (instant signup); if it is enabled, users confirm via the emailed link and then log in. The UI supports both paths.
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173` (or your production web origin).
   - Redirect URLs: add `http://localhost:5173/**` for local dev and `<web-origin>/**` for production. The app redirects to `/login?confirmed=1` after signup confirmation and `/reset-password` after a password reset email.
5. Copy the `.env` values; no service-role key is needed by the application.

## 8. Database migrations

The migration is at [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql). It creates `expenses` and `allowances`, indexes, `updated_at` triggers, check constraints, revokes table privileges from `anon`, grants them to `authenticated`, enables Row Level Security and creates four owner-only policies per table (`select`, `insert`, `update`, `delete`) using `(select auth.uid()) = user_id`.

**Option A — SQL editor (quickest):** open Supabase Dashboard → SQL Editor → paste the full file → Run.

**Option B — Supabase CLI:**

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

**Option C — psql:** `psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql`.

The migration uses `drop policy if exists` before creating policies so it can be re-run safely. `gen_random_uuid()` comes from `pgcrypto` (enabled with `schema extensions` on Supabase).

**RLS verification checklist (SQL editor):**

```sql
select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename in ('expenses','allowances');
select tablename, policyname, cmd from pg_policies where schemaname = 'public';
```

Both tables should report `rowsecurity = true` and four policies each. With only the publishable key and no user session, `select * from public.expenses` returns permission denied (no `anon` privileges).

---

## 9. Gemini configuration

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Put it in `apps/api/.env` as `GEMINI_API_KEY=...` and keep `MOCK_AI=false`.
3. Confirm the model is available to your key: `GEMINI_MODEL=gemini-3.5-flash-lite` (default, checked against the official model list: stable, fastest/most cost-effective 3.5 Flash-Lite model). `gemini-3.6-flash` or `gemini-3.8-flash` are alternatives; avoid `gemini-2.5-flash` which is deprecated and rerouted.
4. Restart the API. `GET /api/health` should show `{"ai":{"mode":"gemini","model":"gemini-3.5-flash-lite"}}`.
5. The key is only read by `apps/api/src/config/env.ts` and never sent to the browser or logged.

How the integration works (details in [`docs/ai-integration.md`](docs/ai-integration.md)):

- `GeminiService` (`apps/api/src/services/ai/gemini.ts`) calls `client.models.generateContent` with `responseMimeType: "application/json"` and a strict OpenAPI response schema, a 20 s timeout and one retry for transient errors.
- The output is validated with `aiExpenseAnalysisSchema` (Zod) and normalised by `finalizeExpenseAnalysis`: non-expense intents lose expense fields; missing amount/low confidence becomes `clarification_required`; missing category defaults to `Other`; missing date defaults to today in Asia/Kolkata; exactly one tip is guaranteed (`FALLBACK_SAVING_TIP` if the model omitted it).
- Language and script detection are deterministic (`detectLanguage` in `@pocket-roast/shared`), honour manual overrides and preserve Bengali script. The prompt tells Gemini which language/script to answer in, and the server writes the detected values back onto the analysis.
- The system prompt treats the user message strictly as data (prompt-injection resistant), forbids discriminatory/abusive content, shames the spending choice rather than the student and requires one realistic tip.

---

## 10. Local development

Two terminals:

```bash
# Terminal 1 — API (http://localhost:4000)
npm run dev:api

# Terminal 2 — Web (http://localhost:5173)
npm run dev:web
```

Both scripts rebuild `packages/shared` first. Open http://localhost:5173, click **Try as Guest**, and start typing — for example: `I spent ₹100 on momos today.`

Production-style local run:

```bash
npm run build
npm run start:api                  # serves apps/api/dist on PORT
npm run preview -w @pocket-roast/web   # serves apps/web/dist on http://localhost:4173
```

Add `http://localhost:4173` to `CLIENT_ORIGIN` to use the preview build against the API.

---

## 11. Testing and quality checks

```bash
npm run typecheck     # tsc --noEmit across shared, api, web
npm run lint          # ESLint 9 flat config (TypeScript + React hooks)
npm test              # all workspaces: shared + API + web
npm run test:api      # Supertest API suite only (36 tests)
npm run test:web      # Vitest + RTL suite only (24 tests)
npm run build         # shared -> api -> web production builds
```

Test coverage highlights:

- **Shared (19 tests):** IST date boundaries (including UTC→IST day rollover), ISO date validation, Hinglish/Banglish/Bengali detection + overrides, expense/AI schema validation, extraction finalisation (missing amount, invalid amount, low confidence, date/category defaults, non-expense stripping), allowance periods and dashboard math.
- **API (36 tests, `MOCK_AI` provider + in-memory store mirroring RLS):** guest vs authenticated AI, auto-save, idempotent retries and concurrent duplicate suppression, clarification, invalid input, multilingual responses and script preservation, roast mode differences, CRUD, mass-assignment/validation failures, per-user isolation, allowance lifecycle, dashboard recalculation after edit/delete, guest-data import (import once), auth boundaries, CORS allow-list, security headers, malformed JSON, guest AI rate limiting, safe 5xx errors and migration RLS assertions.
- **Web (24 tests):** guest localStorage store (versioning, idempotent create, CRUD, sorting, allowance, corruption fallback, quota failure), login/signup validation, access guard redirect vs guest mode, SummaryCards states, ExpenseFormModal validation + edit prefill, ChatItemView rendering/labels/retry, MusicPlayer disabled-by-default/no-autoplay controls.

### Verification snapshot

- `npm run typecheck` → pass (shared, api, web).
- `npm run lint` → pass.
- `npm test` → **79 passing** (shared 19, API 36, web 24).
- `npm run build` → pass; initial HTML preloads only the app entry + Supabase chunk; the 3D scene loads from the lazy `PiggyScene-*.js` chunk.
- Live API checks with `gemini-3.5-flash-lite` → correct extraction for English, Hinglish, Banglish and Bengali script; explicit Bengali override produced Bengali-script roast + tip; missing amount produced `clarification_required`; greeting produced `not_expense`; manual roast and curated motivation endpoints returned valid responses.
- Headless Chrome (desktop 1440×1000) guest journey with live Gemini → **28/28** checks: landing → Try as Guest → chat expense auto-saved locally → dashboard → allowance setup → edit → delete confirmation → empty state → music enable/play/pause (no autoplay) → chat quick-add save + roast; zero console errors.
- Headless Chrome mobile (390×844) → static SVG hero fallback instead of WebGL, mobile menu, no horizontal overflow on landing/chat/dashboard; all checks pass.
- Real Supabase browser auth check → invalid credentials show the friendly error, forgot-password page renders, reset page rejects a missing recovery session; project tables reject anonymous reads (`42501 permission denied`).

---

## 12. Production build and deployment

```bash
npm run build
```

Outputs:

- `packages/shared/dist` — ESM + type declarations.
- `apps/api/dist` — compiled Node ESM server; start with `node apps/api/dist/server.js` (after loading env via `dotenv/config`, already imported by `server.ts`).
- `apps/web/dist` — static SPA (`index.html`, hashed JS/CSS, `/audio/*.wav`, favicon). The Three.js scene is split into the lazy `PiggyScene-*.js` chunk and is not preloaded on first paint.

### API hosting (Render / Railway / Fly.io / a VPS)

- Runtime: Node 22.
- Build command: `npm ci && npm run build -w @pocket-roast/shared && npm run build -w @pocket-roast/api` (or root `npm run build` and run `npm run start:api`).
- Start command: `npm run start:api` or `node apps/api/dist/server.js`.
- Set env vars: `NODE_ENV=production`, `PORT` (from host), `CLIENT_ORIGIN=https://your-web-domain`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MOCK_AI=false`.
- The API is stateless except for the in-process idempotency cache. For multi-instance deployments, replace `IdempotencyStore` with a shared store (see limitations) and enable trust proxy for accurate client IPs behind a load balancer.

### Web hosting (Vercel / Netlify / Cloudflare Pages / static bucket + CDN)

- Build command: `npm ci && npm run build -w @pocket-roast/shared && npm run build -w @pocket-roast/web`.
- Output directory: `apps/web/dist`.
- SPA fallback: rewrite all unknown paths to `/index.html` (React Router routes such as `/chat`, `/dashboard`, `/reset-password`).
- Env vars: `VITE_API_BASE_URL=https://your-api-domain`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Update Supabase Auth Site URL and Redirect URLs to the deployed origin.

### Post-deploy checklist

1. `GET https://your-api-domain/api/health` → `ai.mode: "gemini"`, `auth.configured: true`.
2. Landing page loads; the 3D piggy appears on desktop and the static illustration on mobile/reduced-motion.
3. Guest chat: send `I spent ₹100 on momos today.` → expense saved locally, roast + one tip shown, dashboard updates.
4. Sign up / log in → import dialog offers guest data → import → expense appears in dashboard.
5. Set allowance → confetti; add expense → remaining balance updates; edit/delete → recalculated.
6. Expired Supabase session → API returns 401 → error bubble has Retry.
7. `MOCK_AI=true` deployment → mock labels visible in chat.

---

## 13. API reference

Base URL: `http://localhost:4000`. All error responses use `{ "error": { "code", "message", "details"?, "requestId" } }`.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | public | Status + active AI mode/model + auth configuration flag |
| `POST` | `/api/ai/expense` | optional | Analyse natural-language expense. Signed-in → validated expense auto-saved. Guest → validated structure returned, saves locally. Supports `idempotencyKey`. |
| `POST` | `/api/ai/roast` | optional | Roast + one saving tip for a manually entered expense |
| `POST` | `/api/ai/motivation` | public | Curated original mentor dialogue for a situation (independent of AI provider) |
| `GET` | `/api/expenses` | required | List own expenses (newest first) |
| `POST` | `/api/expenses` | required | Create expense; supports `Idempotency-Key` header |
| `PATCH` | `/api/expenses/:id` | required | Partially update own expense |
| `DELETE` | `/api/expenses/:id` | required | Delete own expense |
| `POST` | `/api/expenses/import` | required | Import guest expenses + allowance, deduplicated by date/amount/description/category for previously imported records |
| `GET` | `/api/allowance` | required | Get allowance or `null` |
| `PUT` | `/api/allowance` | required | Create/update own allowance (one per user) |
| `GET` | `/api/dashboard/summary` | required | Current-period allowance, spent, remaining, counts (IST boundaries) |

Auth: `Authorization: Bearer <supabase-access-token>`. Rate limits: 600 requests / 15 min per IP globally; AI routes 15/min for guests, 60/min for signed-in callers.

Request examples:

```bash
curl -X POST http://localhost:4000/api/ai/expense \
  -H 'Content-Type: application/json' \
  -d '{"message":"I spent ₹100 on momos today.","language":"auto","roastMode":"savage","idempotencyKey":"chat-demo-0001"}'
```

```json
{
  "analysis": {
    "intent": "expense",
    "amount": 100,
    "description": "Momos",
    "category": "Food",
    "expense_date": "2026-12-19",
    "detected_language": "english",
    "detected_script": "latin",
    "roast": "…",
    "saving_tip": "…",
    "confidence": 1,
    "clarification": null
  },
  "saved": false,
  "expense": null,
  "source": "gemini"
}
```

(Category and roast text are model-generated; the schema is fixed.)

---

## 14. Known limitations

- **Email confirmation in Supabase** can be enabled on any project. Signup then requires clicking the emailed link before login; automated authenticated end-to-end runs in this repo therefore use the in-memory RLS-mirroring store and Supabase auth/table contracts are verified by tests + live anon-permission checks. The provided live project has auto-confirm enabled for instant signup.
- **Idempotency store is in-process memory** (10-minute TTL). It protects a single API instance; horizontal scaling needs a shared store (Redis/Postgres). Guest-side idempotency uses deterministic expense ids, so local duplicates are still prevented.
- **Guest data is browser-local** by design and is not synced across devices. Import only de-duplicates against previously imported records on the server, not against manually added ones. Import is capped at 500 expenses per request.
- **Chat history is session-only** and is intentionally not persisted; only structured expense records (and the allowance) are stored. Refreshing the page starts a fresh chat, while the dashboard keeps all saved data.
- **Music tracks are short procedural loops** (~13–16 s) generated in code; they are intentionally simple and replaceable via the manifest. No vocals.
- **Fonts** are loaded from Google Fonts with system fallbacks; offline environments fall back cleanly.
- **3D scene** uses procedural geometry only (no textures); on mobile/reduced-motion/unsupported WebGL the static SVG illustration is shown by design.
- **In-memory rate limits** use the default IP keying; behind a reverse proxy configure `trust proxy` appropriately for real client IPs.
- The provided live Supabase project uses auto-confirm for new signups (no confirmation email required); the test account created during verification remains unconfirmed and harmless.

---

## 15. Recommended next steps

- Replace the in-process idempotency store with Redis/Postgres for multi-instance deployments; add DB-level `client_key` uniqueness if stronger exactly-once semantics are needed.
- Add authenticated Playwright end-to-end coverage against a dedicated Supabase test project (email confirmation disabled) and a `MOCK_AI` deployment.
- Add a Supabase Edge/DB trigger or periodic job to expire unconfirmed test accounts; add account deletion/data export.
- Let users edit allowance deletion explicitly and show historical period summaries; add month navigation (still minimal, no chart bloat).
- Expand language coverage (Devanagari Hindi) and add per-user roast-intensity preferences persisted to their profile.
- Add structured telemetry for Gemini latency/error rates and alerting, with PII-free logs.
- Provide downloadable cleared music tracks in the manifest and an admin-curated dialogue pack if the mentor roster grows.

---

## 16. Documentation

- [`docs/architecture.md`](docs/architecture.md) — architecture, data flow, module boundaries, trade-offs.
- [`docs/ai-integration.md`](docs/ai-integration.md) — Gemini integration, schemas, language handling, mock mode, failure states.
- [`docs/security.md`](docs/security.md) — auth, RLS, API hardening, rate limits, secrets, threat notes.
- [`docs/music-assets.md`](docs/music-assets.md) — audio manifest, provenance, licence and regeneration instructions.
- [`AGENTS.md`](AGENTS.md) — persistent instructions for coding agents working in this repository.
