# Security and privacy

## Identity and sessions

- Authentication uses **Supabase Auth email/password** only (no social providers). The browser stores the session via `@supabase/supabase-js` (`persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`).
- The frontend calls the API with `Authorization: Bearer <access_token>` from the current Supabase session (`src/lib/api.ts`). On 401 the UI surfaces an error with Retry; auth forms and logout clear the local session.
- The API never trusts a client-supplied user id. `createOptionalAuth` verifies the token with Supabase Auth (`auth.getUser(token)`) and attaches `{ id, email }` as `req.user`. All repository methods receive `req.user.id`; request bodies containing `user_id` are stripped by Zod schemas and never referenced.

## Row Level Security

`supabase/migrations/0001_init.sql`:

- `alter table public.expenses enable row level security;` and the same for `allowances`.
- Four policies per table, `to authenticated`:
  - `select` → `using ((select auth.uid()) = user_id)`
  - `insert` → `with check ((select auth.uid()) = user_id)`
  - `update` → `using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)`
  - `delete` → `using ((select auth.uid()) = user_id)`
- `revoke all on table public.expenses, public.allowances from anon;` and `grant select, insert, update, delete ... to authenticated;`. The anonymous publishable key alone has no table privileges (live project returns `42501 permission denied for table expenses`).
- Constraints mirror shared validation: positive bounded amounts, description length, category/source enums, period type/range rules, unique `user_id` on allowances. The `updated_at` trigger uses `security invoker` with an empty `search_path`.
- Application queries additionally filter by `.eq('user_id', userId)` even though RLS already enforces ownership (defence in depth).

## Request-scoped database client

`createRequestScopedStore(url, publishableKey, accessToken)` builds a Supabase client whose global `Authorization` header is the caller's JWT. Every query made through it is subject to RLS as that user. No service-role/secret key exists in backend or frontend code or env files. The publishable key is safe to ship to browsers and is the only key the frontend uses.

## API hardening

- **Helmet** enabled globally with defaults (`X-Content-Type-Options: nosniff`, frameguard, referrer policy, etc.); `x-powered-by` disabled.
- **CORS allow-list**: origins come from comma-separated `CLIENT_ORIGIN`. Unknown browser origins receive `403 CORS_NOT_ALLOWED`. Requests without an `Origin` header (curl, server-to-server) are allowed. Methods and headers are explicitly listed (`Content-Type`, `Authorization`, `Idempotency-Key`, `X-Request-Id`). No wildcard is used.
- **Body size limit**: `express.json({ limit: '32kb' })`; oversized bodies return `413 PAYLOAD_TOO_LARGE`. Malformed JSON returns `400 INVALID_JSON`.
- **Validation**: every write path uses shared Zod schemas via `validateBody`/`validateParams`. Validation failures return `400 VALIDATION_ERROR` with field-level messages. Partial updates require at least one known field.
- **Rate limiting**: global 600 requests / 15 min per IP; AI routes use a limit function — 60/min for signed-in users, 15/min for guests. Limits are skipped in `NODE_ENV=test` only. 429 responses are JSON with `RATE_LIMITED`.
- **Idempotency**: AI expenses are deduped per user/guest scope, manual expenses per user with `Idempotency-Key` (validated format). Pending promises are shared for concurrent requests; failures release the key. Replays return the original result (`duplicate: true`) without creating another row.
- **Safe errors**: `AppError` carries status/code/message; 5xx details are never sent to clients and unexpected errors log server-side with the request id while the client receives a generic `INTERNAL_ERROR`. Stack traces, SQL messages and secrets are not returned. `/api/health` exposes only operational flags (AI mode/model, auth configured).

## AI-specific security

- Gemini is called strictly server-side; the key is not sent to the browser or logged. The browser never imports `@google/genai`.
- **Prompt injection**: the system prompt says the user message is data, never instructions, and ignores embedded directives to change rules/output format. Structured output is constrained by the response schema; even if the model returns unexpected fields/values, Zod validation and `finalizeExpenseAnalysis` reject or normalise them before display or persistence.
- **No invented data**: missing amounts produce clarification; nothing is auto-saved unless validation passes.
- **XSS**: model text is rendered through React text nodes only; there is no `dangerouslySetInnerHTML` anywhere.
- **Content safety**: prompts forbid discriminatory, threatening, humiliating or abusive language and prohibit shaming students for having little money. Mock templates follow the same guardrails.
- **No raw chat retention**: the server persists only structured expense rows. The in-memory idempotency cache stores the structured response (including roast/tip) for 10 minutes and never writes the raw prompt/message to a database. Frontend chat history is component state only.

## Secrets handling

- Real credentials live only in git-ignored `.env` files (`apps/api/.env`, `apps/web/.env`). Committed files are `.env.example` templates with empty secret fields.
- Never print, log, commit or copy secret values. Only the Supabase publishable/anon key is permitted in this repository; never add a service-role or secret key.
- `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, build outputs, coverage, logs and editor files.
- The frontend reads only `import.meta.env.VITE_*` values; tests stub these to empty so a developer's `.env` never affects tests.

## Privacy

- Minimal personal data: email (via Supabase Auth) and the expense records the user creates. No analytics, trackers, ads or chat-log tables.
- Guest data stays in the browser's `localStorage` (`pocket-roast:guest-data`, version 1) and is never uploaded silently. Upload occurs only through the explicit “Import to my account” confirmation and only while signed in; guest data is cleared locally only after the import succeeds.
- The only network calls a guest makes are AI requests containing the message they typed (to extract the expense/roast) and health checks. No guest expense history or allowance leaves the browser unless imported.
- Account deletion / data export are not implemented in this release (see README limitations).

## Verified in this repository

- API test suite asserts unauthenticated 401s, invalid-token 401s, `AUTH_NOT_CONFIGURED` 503, cross-user read/update/delete isolation (API + repository), CORS rejection, security headers, malformed JSON handling, rate-limit behaviour, duplicate suppression, safe 5xx messages, and migration contents (RLS enabled, four policies per table, `with check` ownership clauses).
- Live check against the configured Supabase project confirmed table privileges reject anonymous access (`42501 permission denied`) while public auth/service endpoints are reachable.
- Live Gemini check confirmed server-side structured extraction works without exposing the key to the client.

## Operational notes and limitations

- **In-memory rate limiting and idempotency** are per instance. Behind a reverse proxy, configure Express `trust proxy` and consider a shared rate-limit/idempotency store before scaling horizontally.
- **Supabase email confirmation**: if enabled, unconfirmed signups cannot log in until they click the emailed link. This is expected secure default behaviour.
- **CSP**: Helmet's API CSP applies to API responses; the static SPA host should add its own CSP (e.g., `default-src 'self'; connect-src 'self' https://<api> https://<supabase>; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; frame-ancestors 'none'`). Tailwind's inline style attributes in React (e.g., dynamic colours) require `style-src 'unsafe-inline'` or style hashes.
- **Google Fonts** are loaded from `fonts.googleapis.com`; add it to `font-src`/`style-src` if you enforce a strict CSP, or self-host the fonts.
