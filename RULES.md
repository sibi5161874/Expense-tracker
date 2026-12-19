# RULES.md — Enforced Engineering, Security & Product Rules (KashMap)

Authoritative engineering rules for `sibi5161874/Expense-tracker` (web, mobile,
and `packages/shared`). Cite section numbers (`RULES.md §N`) when a rule is in
tension with a request or during code review.

---

## §1. Row-Level Security (RLS) & `user_id` Isolation
- KashMap is **single-user-per-account** (`user_id = auth.uid()`), never
  org/multi-tenant.
- Every user-owned table MUST have a Supabase migration under
  `supabase/migrations/` with RLS enabled and policies enforcing
  `user_id = auth.uid()`.
- Every query in `packages/shared/src/queries/` and `apps/web/src/app/api/`
  MUST scope reads/writes to the authenticated user.
- Run `pnpm --filter web verify:rls` whenever RLS policies or query filters
  change (against a dedicated test Supabase project, never production).

## §2. `service_role` Scoping
- Never expose or use the Supabase `service_role` key in client bundles, mobile
  code, or normal user-authenticated routes.
- `service_role` is allowed ONLY in server-only contexts that have no user
  session (e.g., Razorpay payment webhooks, scheduled cron/archival jobs).

## §3. File & Function Size Limits
- Keep files `<= 250` lines and functions `<= 50` lines where practical.
- Split by responsibility (schema, pure logic, query, UI primitive), not
  arbitrary line slicing.

## §4. PDF & Report Export
- Web PDF exports MUST be table-driven via `jsPDF` + `jspdf-autotable` — **never**
  DOM screenshots (screenshots break pagination, disable text selection, and
  fail across zoom/screen sizes).
- Mobile exports use `expo-print` (PDF) and `papaparse` (CSV).

## §5. Entitlements, Pricing & Feature Gates
- `packages/shared/src/config/tierConfig.ts` (`FEATURE_GATES`,
  `PAID_TIER_ENABLED`, `PRICING`, `APP_BRANDING`) is the **single source of
  truth**.
- Never hardcode prices, free-tier limits, or Pro gates in components or routes.
- `packages/shared/src/logic/entitlements.ts`'s `resolveEffectiveTier()`
  recomputes tier live from trial/lifetime dates; enforce Pro gates server-side.

## §6. API Validation, Error Logging & Rate Limiting
- Validate all API/mutation inputs with Zod schemas from
  `packages/shared/src/schemas/`.
- Log server errors with a traceable `requestId` and return safe, actionable
  user messages (never leak stack traces or secrets; surface `requestId` in UI
  error states for support).
- Public or external-API-backed endpoints (price feeds, AI chat, auth) MUST
  enforce rate limiting.

## §7. Auth Middleware & Public Paths
- Keep the auth-middleware public-path bypass list explicit and minimal
  (`/`, `/features`, `/how-it-works`, `/pricing`, `/privacy`, `/terms`,
  `/donate`, `/reports-overview`, `/mobile-checkout`, `/login`, `/signup`,
  `/forgot-password`, `/reset-password`, webhook endpoints).

## §8. Verification Gate Order
Run in order before merging or declaring a feature complete:
1. `pnpm --filter shared test` & `pnpm --filter shared typecheck`
2. `pnpm --filter web typecheck` & `pnpm --filter web lint`
3. `pnpm --filter web build` (authoritative production check)
4. `pnpm --filter mobile typecheck` & `pnpm --filter mobile test`
5. `pnpm --filter web verify:rls` (if RLS/queries changed)

## §9. Import Confidence & Self-Reconciliation
- Register supported banks/brokers in `packages/shared/src/logic/institutions.ts`
  with an explicit confidence tier (`verified` | `partial` | `heuristic`).
- Bank statement imports (`bankStatementImport.ts`) MUST self-reconcile
  against the file's own running balance and surface the confidence/result
  honestly (Split-Road Rule).

## §10. Schema & Query Co-Location
- Put shared Zod schemas in `packages/shared/src/schemas/`, queries in
  `packages/shared/src/queries/<domain>/index.ts`, and pure business logic
  with co-located `*.test.ts` unit tests in `packages/shared/src/logic/`.

## §11. Date & Timezone Safety (IST vs UTC)
- Never use raw ISO strings (`2026-12-15T...`) in user-facing UI; format as
  `15 Dec 2026` or relative (`Today`, `Yesterday`).
- Date-only filters and grouping (e.g. `transactions/date/[date]`, monthly
  budgets, maturity calendars) MUST account for local/IST calendar dates so
  midnight UTC offsets never shift a transaction to the wrong day.

## §12. Component & Derived-Value Discipline
- Compute derived financial metrics (net worth, XIRR, P&L, essentials score)
  in `packages/shared/src/logic/` rather than storing redundant derived columns.
- Reuse shared UI primitives (`Card`, `Button`, `Input`, `BottomSheet`, `Dialog`,
  `Table`) and formatting helpers (`formatINR`) rather than duplicating them.

## §13. UI Design, States, Cards & Anti-Slop
- Follow `DESIGN.md` (authoritative tokens, liquid glass, motion) ->
  `UI_SPEC.md` -> `AGENTS.md` -> `.agents/skills/{ui-design,ui-states,ui-cards,anti-slop,ui-audit}/SKILL.md`.
- Explicitly model `null` (loading) vs `[]` (empty) vs `error` vs `overflow` vs
  `loaded`; never initialize async collections as `[]`.

## §14. Offline-First & Queue Idempotency (Mobile)
- Offline mutations (transactions, investments, cashbook, assets, goals,
  recurring, budget limits) MUST survive cold restarts and sync idempotently
  without duplicating records on retry or double-tap.
- Never fake "synced" when offline; show `"saved locally — will sync"` vs
  `"synced"` vs `"retry needed"`.

## §15. Large-Dataset & Low-End Device Performance
- Lists that can grow to 1,000+ rows (transactions, holdings, cashbook) MUST
  use pagination or virtualized rendering (`FlatList` / `FlashList` / paginated
  table) with stable item heights and no heavy per-row animations.

## §16. Localization (`i18n`) Parity
- Support `en`, `hi`, `ta`, `ml`, `te` without hardcoded English error strings
  in shared logic or truncated/overlapping controls under ~35% text expansion.

## §17. Secrets & Environment Hygiene
- Never commit `.env*`, API keys, service role keys, or user tokens. Keep
  `.env.example` updated when adding required environment variables.

## §18. Testing Discipline
- For bug fixes, write a failing unit/integration test reproducing the bug
  first, then fix it. Unit-test pure logic in `packages/shared` (Vitest) and
  critical mobile/web flows (Jest / Playwright).

## §19. Payment Webhook & Capture Idempotency
- Both `apps/web/src/app/api/payments/create-order` and `webhook` MUST funnel
  entitlement grants through `apps/web/src/lib/applyPaymentCapture.ts` so
  webhook retries or race conditions never apply a payment twice.
