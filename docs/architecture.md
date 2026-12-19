# Architecture

## System overview

```text
Browser (React SPA, apps/web)
  ├── Supabase Auth (email/password) ── session JWT
  ├── localStorage guest store (versioned, auth-free)
  └── fetch → Express API (apps/api)
                 ├── optionalAuth: verify JWT with Supabase Auth
                 ├── request-scoped Supabase client (publishable key + user JWT → RLS)
                 ├── AI service → Gemini (@google/genai) or labelled mock provider
                 └── in-process IdempotencyStore
                        │
                        ▼
               Supabase PostgreSQL (expenses, allowances, RLS)
```

The product is an npm-workspaces monorepo with three packages:

| Workspace | Role |
| --- | --- |
| `packages/shared` (`@pocket-roast/shared`) | Zod schemas, inferred types, constants (categories, roast modes, languages, mentors, music mood mapping), IST date helpers, allowance/dashboard math and language detection. Built to ESM `dist/` and consumed by both apps. |
| `apps/api` (`@pocket-roast/api`) | REST API. Express 4, TypeScript ESM. `createApp(deps)` in `src/app.ts` wires controllers, routes, middleware and services; `src/server.ts` loads env and listens. |
| `apps/web` (`@pocket-roast/web`) | React 18 + Vite + Tailwind SPA. Landing page, auth pages, chat and dashboard. |

## API request lifecycle

1. `requestIdMiddleware` attaches a request id (`X-Request-Id`).
2. Helmet sets security headers; CORS checks the `CLIENT_ORIGIN` allow-list.
3. `express.json({ limit: '32kb' })` bounds body size.
4. Rate limiters: global (600/15 min per IP) and AI (limit function: 60/min signed-in, 15/min guest). Both are bypassed when `NODE_ENV=test`.
5. Route-level `validateBody` / `validateParams` parse with shared Zod schemas.
6. Middleware:
   - `createOptionalAuth`: no `Authorization` header → guest continues. Valid `Bearer` token → `req.user`, `req.accessToken`, `req.store` (request-scoped Supabase client). Invalid/expired → 401. Token present but Supabase env missing → 503 `AUTH_NOT_CONFIGURED`.
   - `requireAuth`: rejects requests without `req.user`/`req.store` (guards `/api/expenses`, `/api/allowance`, `/api/dashboard`).
7. Controllers delegate to services; services use the `DataStore` port (`src/database/types.ts`).
8. `createErrorHandler` maps `AppError`/`ZodError`/body-parser errors to `{ error: { code, message, details?, requestId } }`. 5xx details are stripped and internals never leak.

## Persistence port and RLS mirroring

`DataStore` = `{ expenses: ExpenseRepository, allowances: AllowanceRepository }`. Every method takes `userId` explicitly and filters by ownership.

- **Production** (`src/database/supabase.ts`): `createRequestScopedStore(url, key, accessToken)` creates a Supabase client carrying the caller's JWT in `Authorization`. PostgreSQL RLS additionally enforces `(select auth.uid()) = user_id` for select/insert/update/delete on both tables. The API uses only the publishable key; no service-role key exists in the codebase.
- **Tests** (`src/database/memory.ts`): `createMemoryBackend().createStoreForUser(userId)` filters by the owner id, mirroring RLS. Cross-user access attempts return `null`/`false`, and the API surfaces 404. Tests never call Supabase or Gemini.

## Data model

`expenses`: `id uuid`, `user_id uuid → auth.users`, `amount numeric(12,2) > 0 ≤ 10,000,000`, `description` (1–120 chars), `category` (8-value check), `expense_date date`, `source` (`chat | manual | import`), `created_at`, `updated_at`. Index on `(user_id, expense_date desc, created_at desc)`.

`allowances`: `id uuid`, `user_id uuid unique → auth.users`, `amount`, `period_type` (`daily | weekly | monthly | custom`), nullable `start_date`/`end_date` constrained to custom ranges only with `end_date >= start_date`, timestamps. One allowance per user; `PUT /api/allowance` upserts on `user_id`.

Expense IDs come from the DB (`gen_random_uuid()`). Guest records use `guest-<uuid>` or `guest-<idempotencyKey>` ids in localStorage.

## AI and expense-saving flow

```text
POST /api/ai/expense { message, language, roastMode, idempotencyKey }
  → IdempotencyStore.run(`ai-expense:${userId ?? 'guest'}`, key, task)
      → provider.analyzeExpense (Gemini structured JSON or mock)
      → finalizeExpenseAnalysis (Zod + invariants)
      → if shouldSave && signed-in: store.expenses.create(..., 'chat')  // awaited
      → response { analysis, saved, expense, source }
  → Guest: web client saves validated fields locally with deterministic id
  → Auth: response already contains the persisted expense; dashboard queries invalidated
```

Key decisions:

- **Validation before persistence.** The model output is parsed, normalised and only then saved. A persistence failure throws, the idempotency key is released and the client receives an error with Retry — never a false `saved: true`.
- **Guest idempotency.** The server caches the guest response by idempotency key, and the web guest store derives the local expense id from the same key (`guest-<idempotencyKey>`), so retries are naturally idempotent.
- **Manual quick-add in chat** saves the expense first (via `/api/expenses` or guest store) and then requests `/api/ai/roast`. If the roast request fails, the UI states that the expense was saved and offers “Retry roast” with the same expense payload.
- **In-process idempotency** is deliberate for this single-instance hackathon release: zero infrastructure, handles concurrent duplicate clicks through shared pending promises, TTL 10 minutes. The limitation and replacement path are documented in the README.

## Frontend architecture

- **Routing** (`src/App.tsx`): public landing + auth pages; `/chat` and `/dashboard` live under `RequireAppAccess` + `AppShell`. Access requires a Supabase session **or** the guest-mode flag; otherwise redirect to `/login`.
- **Auth** (`contexts/AuthContext.tsx`): wraps `supabase.auth.getSession()` and `onAuthStateChange`; maintains the guest-mode flag in localStorage (`pocket-roast:guest-mode`) and clears it on login/logout.
- **Data layer** (`hooks/useFinance.ts`):
  - `useExpenseList` and `useDashboardSummary` call both React Query (enabled only when signed in) and `useSyncExternalStore` over the guest store unconditionally (rules of hooks), then select based on `user`.
  - Guest summary is computed locally with the shared `computeDashboardSummary` using IST boundaries; authenticated summary comes from `/api/dashboard/summary`.
  - `useFinanceActions` exposes create/update/delete/setAllowance/importGuestData; auth mutations hit `financeService` and invalidate `['finance']`; guest mutations update the store synchronously.
  - No optimistic UI is used for saves, so a displayed “saved” state always reflects a completed write.
- **REST boundary**: only `src/services/financeService.ts` knows endpoint paths/HTTP verbs. `src/lib/api.ts` handles fetch, auth header, idempotency header, error normalisation and network errors.
- **Guest store** (`src/store/guestStore.ts`): single versioned key `pocket-roast:guest-data` (`version: 1`). Reads validate with `guestDataSchema`; corrupt/old data falls back to empty. Mutations persist first, then update the cache and notify subscribers; storage failures throw and leave state unchanged. Cross-tab updates arrive via the `storage` event. `src/lib/guestStore.ts` re-exports it for stable imports.
- **Landing 3D**: `Hero3D` chooses the static SVG fallback for ≤767px, `prefers-reduced-motion`, missing WebGL or runtime errors, and lazy-loads `PiggyScene` (`React.lazy` + error boundary + Suspense). Three.js and the scene live in a dynamic chunk that is **not** preloaded in the built `index.html`. The piggy bank and coins are procedural geometry with idle animation and pointer parallax.
- **Styling**: Tailwind config holds colour ramps (navy, royal, sun, paper), typography, shadows and keyframes; `styles/index.css` defines reusable component classes (`btn-*`, `card`, `input`, `select`, `chip*`, `skeleton`) and `prefers-reduced-motion` overrides.
- **Modals**: portal-based `Modal` focuses the panel, closes on Escape/backdrop, restores focus and reads `onClose` through a ref so unstable inline callbacks do not refire the focus effect (regression-tested).
- **Music**: `MusicContext` holds the current mood; `MentorPanel` derives it from the active situation; `MusicPlayer` starts disabled, never autoplays and is described in `docs/music-assets.md`.
- **Mentors**: curated data in `@pocket-roast/shared` (`MENTORS`) feeds `MentorPanel` and the deterministic `POST /api/ai/motivation` endpoint. The system is independent of expense recording.

## Trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| Shared package built to `dist/` instead of source exports | Works for tsc/NodeNext API builds, tsx, Vite and Vitest without bundler plugins | Must rebuild shared after editing contracts |
| In-memory idempotency + rate limits | No extra infrastructure for a hackathon deployment | Not shared across horizontally scaled instances |
| Client-computed guest dashboard | Instant, offline-friendly, consistent | Must stay in sync with shared math (it imports the same functions) |
| Curated mentor dialogue (not AI-generated) | Deterministic, safe, fast, no IP risk | Fixed dialogue set |
| Procedural audio loops | Original, licence-clean, no external downloads | Short simple loops; replaceable via manifest |
| Landing 3D fallback first, hydration-free | Avoids loading Three.js on mobile/unsupported devices | Desktop scene loads after initial paint (Suspense fallback shown) |
