# AGENTS.md — Pocket Roast AI

Persistent project instructions for coding agents. Read this before changing code. Keep it current when architecture, commands or conventions change.

## Project summary

Pocket Roast AI is a student expense companion for the North Bengal AI Hackathon 2026. Users describe expenses in natural language (English, Hinglish, Bengali script, Roman Bengali). The Express API asks Gemini for structured JSON, validates it with Zod, saves clear expenses automatically, and returns a roast plus exactly one saving tip. Guests use versioned localStorage and are never uploaded silently. The web app also has a Supabase-authenticated dashboard, allowance tracking, original anime-inspired mentors and an optional original music player.

Tagline: **“Your spending habits deserve a reality check.”**

## Repository layout

npm workspaces monorepo:

- `packages/shared` (`@pocket-roast/shared`) — the single source of truth for Zod schemas, inferred types, constants, mentors, language detection, IST date helpers and allowance/dashboard math. Builds to `dist/`; every other workspace consumes the built output.
- `apps/api` (`@pocket-roast/api`) — Express 4 + TypeScript ESM API. `src/server.ts` boots `createApp()` from `src/app.ts` (dependency-injected for tests).
- `apps/web` (`@pocket-roast/web`) — React 18 + Vite + Tailwind SPA. `src/services/financeService.ts` is the only place that knows REST paths; `src/hooks/useFinance.ts` unifies authenticated (React Query + API) vs guest (store) behaviour; `src/store/guestStore.ts` owns localStorage.
- `supabase/migrations/0001_init.sql` — schema, privileges, RLS policies.
- `scripts/generate_audio.py` — deterministic synthesis of the original music loops.
- `docs/` — architecture, AI, security and music-asset decisions.

## Commands

Use Node.js 22 LTS (`engines.node >= 20.19.0`). Run from the repository root.

```bash
npm install                 # postinstall builds packages/shared
npm run dev:api             # builds shared, then tsx watch on API (port 4000)
npm run dev:web             # builds shared, then Vite dev server (port 5173)
npm run typecheck           # builds shared, then tsc --noEmit everywhere
npm run lint                # ESLint 9 flat config
npm test                    # shared + api + web tests
npm run test:api            # Supertest API suite
npm run test:web            # Vitest + RTL web suite
npm run build               # shared -> api -> web production builds
npm run start:api           # node apps/api/dist/server.js
npm run preview -w @pocket-roast/web
```

If you edit `packages/shared/src`, run `npm run build -w @pocket-roast/shared` (or any root command above) before typechecking/testing the apps. Definition of done for any change: `npm run typecheck && npm run lint && npm test && npm run build`.

## Environment and secrets

- `.env` files may exist locally (`apps/api/.env`, `apps/web/.env`) and are git-ignored. **Never print, echo, log, commit or copy secret values** (Gemini key, Supabase keys, tokens). Only `.env.example` files are committed.
- Backend env: `PORT`, `NODE_ENV`, `CLIENT_ORIGIN` (comma-separated), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MOCK_AI`.
- Frontend env: `VITE_API_BASE_URL` (`VITE_API_URL` accepted as fallback), `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Only the Supabase **publishable/anon** key is allowed anywhere in this repo. Never add a service-role/secret key to frontend or backend code. The browser only uses the publishable key + the user's session JWT; RLS enforces isolation.
- Tests must not depend on ambient `.env` values. `apps/web/src/test/setup.ts` stubs Vite env vars to empty; API tests inject `testConfig` with the mock provider and in-memory store.
- Default Gemini model is `gemini-3.5-flash-lite` (verified against official docs, Dec 2026; `gemini-2.5-flash` is deprecated). Keep the model configurable via `GEMINI_MODEL` and re-check docs before changing it.

## Architecture rules

1. **Shared contracts first.** Any request/response shape used by both API and web belongs in `packages/shared/src/schemas` with a Zod schema; derive types from it. Do not duplicate validation rules ad hoc in controllers or components.
2. **Business logic is not in UI or route handlers.** Controllers parse/validate and delegate to services (`apps/api/src/services/*`); React components use hooks/services (`apps/web/src/hooks`, `src/services`).
3. **Persistence is behind `DataStore`** (`apps/api/src/database/types.ts`). Production uses `createRequestScopedStore(url, key, accessToken)` (client carries the caller's JWT → RLS). Tests use `createMemoryBackend()` whose repositories filter by `userId`, mirroring RLS. Every repository method takes `userId` from the verified token, never from request bodies.
4. **Auth.** `createOptionalAuth` resolves `Authorization: Bearer <jwt>` via Supabase `auth.getUser(token)`, attaches `req.user`, `req.accessToken`, `req.store`. Guest requests have no token and can only reach `/api/ai/*` and `/api/health`. `requireAuth` guards `/api/expenses`, `/api/allowance`, `/api/dashboard`. Invalid/expired token → 401 (client surfaces Retry); missing Supabase env with a token → 503 `AUTH_NOT_CONFIGURED`.
5. **Errors.** Throw `AppError` subclasses; `createErrorHandler` maps them to `{ error: { code, message, details?, requestId } }`. Never leak stack traces, SQL/internal messages or secrets in responses. 5xx `details` are stripped. Zod errors become 400 `VALIDATION_ERROR` with field details.
6. **Rate limiting.** Global 600/15 min per IP; AI route limit is a function of auth state (15/min guest, 60/min signed-in) and is skipped when `NODE_ENV=test`. Preserve the stricter guest budget.
7. **Idempotency.** `IdempotencyStore.run(scope, key, task)` dedupes concurrent and repeated requests. AI expense scope is `ai-expense:<userId|guest>`; manual expenses use `expense:<userId>` with the `Idempotency-Key` header. If persistence fails, the task throws and the key is removed so retries can succeed. Guest expenses saved from chat use deterministic ids `guest-<idempotencyKey>`.
8. **Never claim a save that did not happen.** Do not return `saved: true` before the repository call resolves. Guest chat saves only after the server-validated analysis arrives; if localStorage fails, report `saved: false` and show an error toast. Manual chat flow may save the expense even if the subsequent roast request fails — the UI must state that clearly and offer “Retry roast”.
9. **No raw chat persistence.** Server stores only structured expense rows; the frontend keeps chat items in component state for the active session. Don't add chat-log tables or analytics without an explicit requirement and privacy review.

## AI rules (`apps/api/src/services/ai`)

- `AiProvider` interface → `createGeminiAiProvider` (`gemini.ts`) and `createMockAiProvider` (`mock.ts`). `createAiProvider(config)` selects mock when `MOCK_AI=true`, Gemini when a key exists, otherwise a provider that throws 503 `AI_NOT_CONFIGURED`.
- Gemini is called only server-side through `@google/genai` with `responseMimeType: 'application/json'` + explicit response schema (`GEMINI_EXPENSE_SCHEMA`, `GEMINI_ROAST_SCHEMA` in `prompt.ts`). Parse → validate with `aiExpenseAnalysisSchema` → `finalizeExpenseAnalysis`.
- `finalizeExpenseAnalysis` invariants:
  - `intent` is `expense | not_expense | clarification_required`.
  - Expense needs a positive amount, description and `confidence >= 0.6`; otherwise convert to `clarification_required` with all expense fields/saving tip null and a helpful question. Never invent an amount.
  - Missing category → `Other`; missing/invalid date → today in `Asia/Kolkata`.
  - Non-expense intents strip amount/description/category/date/tip.
  - Expenses always carry exactly one non-empty `saving_tip` (fallback constant if needed).
- Language: `detectLanguage(text, override)` in shared is authoritative. Respect explicit `hinglish | bengali | banglish`; Bengali script is never transliterated. `bengali` → `script: bengali`; English fallback when nothing matches. The server overrides the model's `detected_language`/`detected_script` with this deterministic result. Prompts include script and tone instructions and treat the user message strictly as data.
- Tone guardrails: friendly / savage / ultra_savage; playful, never discriminatory, threatening, humiliating or abusive; never shame students for having little money; mock the spend, not the person.
- **MOCK_AI labelling is non-negotiable.** Mock responses carry `source: 'mock'`; the web UI renders “Demo AI (mock) · not Gemini” per message plus a banner when health reports mock mode. Never make mock output indistinguishable from Gemini.
- Adding a new AI field: update the shared Zod schema, the Gemini response schema and prompt, the mock provider, finalize logic and tests together.
- `POST /api/ai/motivation` is curated/deterministic (no external calls) and returns original English dialogue from `MENTORS` in shared.

## Data and date rules

- Currency is INR. Amounts are positive, ≤ 10,000,000, rounded to 2 decimals. Categories: Food, Snacks, Transport, Entertainment, Shopping, Education, Personal Care, Other.
- Allowance period types: `daily`, `weekly` (Mon–Sun), `monthly` (calendar month), `custom` (requires startDate & endDate; start ≤ end). Non-custom allowances must not carry dates. One allowance per user (`user_id` unique, upsert on conflict).
- All "today"/period boundaries use `todayInIST()` (Intl with `Asia/Kolkata`), never server local time. `computeDashboardSummary` returns `remaining: null` when unconfigured or when a custom period is inactive; do not show a misleading 0.
- Expense dates are calendar strings `YYYY-MM-DD` validated with real calendar checks; never use `new Date('YYYY-MM-DD')` with local parsing in UI — use helpers in `apps/web/src/lib/format.ts`.

## Security checklist for changes

- New table → new migration with RLS enabled, owner-only policies for select/insert/update/delete using `(select auth.uid()) = user_id`, explicit grants, and no `anon` access. Add a test assertion or SQL documented check.
- New endpoint → Zod `validateBody`/`validateParams`, correct auth middleware, rate-limit coverage, safe errors, tests for unauthenticated + cross-user access.
- Never trust client-supplied `user_id`, roles, dates of ownership or amounts bypassing shared schemas. CORS uses the `CLIENT_ORIGIN` allow-list (no wildcard with credentials).
- Body limit stays ≤ 32 kB unless there is a documented reason; keep Helmet enabled.
- Frontend: never import the Gemini key or a Supabase secret; only `import.meta.env.VITE_*` with the publishable key. Escape/render all model text as React text (no `dangerouslySetInnerHTML`).

## Frontend conventions

- Design language: off-white `paper` background, navy (`navy-*`) + royal blue (`royal-*`) primaries, subtle yellow (`sun-*`) accents, soft gradients, `card`, generous whitespace, rounded-2xl/3xl, restrained shadows. Use the component classes in `src/styles/index.css` (`btn-primary`, `btn-secondary`, `card`, `input`, `select`, `chip*`, `skeleton`) and Tailwind tokens in `tailwind.config.ts`. Avoid a generic dashboard look and avoid excess colours/shadows.
- Keep components focused (chat item rendering, form modal, summary cards, mentor panel, music player are separate). Don't build a giant page component.
- Accessibility: labelled inputs (`htmlFor`/`id`), `aria-label` on icon-only buttons, `aria-live` for chat/toasts/typing, `role="dialog"` + `aria-modal` + Escape + focus restore in `Modal`, visible focus rings, `prefers-reduced-motion` respected (CSS + `useReducedMotion` + confetti + 3D fallback). Buttons need discernible text; decorative icons get `aria-hidden`.
- Modals receive unstable inline `onClose` callbacks — `Modal` reads it through a ref so the focus effect depends only on `open`. Do not add `onClose` back to the effect deps (it steals focus on each keystroke; covered by tests).
- Landing 3D: `Hero3D` lazy-loads `PiggyScene`; it must render `PiggyFallback` on ≤767px viewports, `prefers-reduced-motion`, missing WebGL or runtime errors. Keep the Three.js chunk out of initial preloads (no manualChunk for three; verified via built `index.html`). The 3D piggy bank and coins are original procedural geometry.
- Guest mode: `useExpenseList` / `useDashboardSummary` always call both React Query and `useSyncExternalStore` hooks (unconditionally) and choose based on `user`. Guest mutations update the store synchronously and notify subscribers. Authenticated mutations invalidate `['finance']` queries.
- After login, `AppShell` offers import when `guestHasData()` is true and the user hasn't dismissed it for this tab/user (`sessionStorage`). Import requires explicit confirmation, posts to `/api/expenses/import`, clears guest data only after success and celebrates with `celebrateImport`.
- Confetti policy: only allowance setup completion, savings milestones (spent ≥ 30% and remaining ≥ 50% of pocket money, once per period key) and import. Never on every routine expense. Use `src/lib/confetti.ts`.
- Anime mentors: names, avatars, palettes and dialogue are original works created for this project. Never add existing anime characters, likenesses, franchise names/logos, copied dialogue, voice performances or OSTs. Avatars are code-drawn SVG in `MentorAvatar.tsx`; dialogue lives in shared `MENTORS` and is always English. Keep the mentor system independent from expense recording.
- Music: `MusicPlayer` starts disabled and must **never autoplay**. Enable → explicit Play. Context mood is set by `MentorPanel` from `MUSIC_MOOD_BY_SITUATION`; all controls are labelled. Manifest in `src/lib/musicManifest.ts` documents title, artist, licence, provenance for every track. Bundled loops are original procedural renders from `scripts/generate_audio.py` (CC0). If adding a track, only use original or properly licensed audio and update `docs/music-assets.md`; if no cleared track exists for a mood, render the empty state rather than downloading copyrighted music.
- Errors/loading: skeletons for dashboard cards/list, empty states with next actions, inline error cards with Retry, toasts for success/failure, no fake success toasts, no optimistic save claims.

## Testing conventions

- Shared logic → `packages/shared/src/__tests__/shared.test.ts` (Vitest).
- API → `apps/api/tests/*.test.ts` using `createTestContext()` from `helpers.ts` (Supertest, in-memory backend, fake bearer tokens `test-<userId>`; `testConfig.supabaseUrl` is present so optional auth checks pass, while fake `authService` verifies tokens). Never call real Gemini/Supabase from tests.
- Web → `apps/web/src/test/*.test.tsx` (jsdom, setup stubs env). Use Testing Library queries by role/label; `userEvent` for interactions. Cleanup/localStorage clearing happens in setup `afterEach`.
- When fixing a bug, add the regression test that would have caught it (e.g., modal focus stability, duplicate idempotency, missing amount → clarification).

## Docs and housekeeping

- Keep README (setup, env, migrations, commands, limitations) and `docs/*` in sync with behaviour changes. Update `docs/music-assets.md` when the manifest changes.
- Do not commit `.env` files, build artefacts (`dist/`), coverage or node_modules. Do not add unnecessary dependencies/frameworks; prefer existing utilities and shared contracts.
- Out of scope for this release: native apps, social login, multi-currency, complex analytics/charts, gamification, AI promo reels.
