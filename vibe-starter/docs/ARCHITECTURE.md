# ARCHITECTURE.md — How KashMap Is Actually Built

Real, not a template. Spells out the end-to-end shape across web, mobile, and
`packages/shared`.

## System overview

```mermaid
flowchart LR
    Browser -->|HTTPS| Web[apps/web\nNext.js 16 App Router]
    Mobile[apps/mobile\nExpo Router] -->|HTTPS / direct queries| Supabase[(Supabase\nPostgres + Auth, RLS per-user)]
    Mobile -->|Linking.openURL for checkout/OAuth/AI| Web
    Web -->|server actions / route handlers| Supabase
    Web --> Razorpay[Razorpay\ncreate-order / webhook]
    Web --> PriceFeeds[Live price / FX / stock fundamentals APIs]
    Web --> LLM[AI chat provider]
    Both[Web + Mobile] -.imports.-> Shared[packages/shared\nschemas, queries, logic]
```

Mobile reuses the same `packages/shared` business logic and Supabase queries as
web — the split is UI only, not logic. Per `MOBILE_APK_PLAN.md`, mobile links
out to the web app via `Linking.openURL(WEB_APP_URL)` for payments, Google
OAuth, AI chat, and live-price refresh, and maintains offline-first local
persistence for core entities.

## There is no separate backend process

`apps/web`'s Next.js route handlers (`apps/web/src/app/api/*`) ARE the backend.
Shared logic, Zod schemas, and Supabase query functions live in `packages/shared`
so `apps/mobile` calls Supabase directly without going through `apps/web` for
standard reads/writes.

## Request lifecycle (web)

1. Browser calls a Next.js route handler or server action.
2. Input validated against a Zod schema from `packages/shared/src/schemas`.
3. Query runs against Supabase using the user's session (anon key + JWT) —
   RLS enforces `user_id = auth.uid()`.
4. `service_role` is used only where no user session exists (Razorpay webhook,
   cron/archival jobs) — see `RULES.md §2`.
5. Response shape, `requestId` error logging, and rate limiting follow `RULES.md §6`.

## Request lifecycle (mobile)

Mobile calls `packages/shared`'s Supabase query functions directly with its own
authenticated Supabase client and caches/queues data locally for offline-first
resilience (`RULES.md §14`). The same RLS policies apply.

## Payments

`apps/web/src/app/api/payments/create-order` (user session) and
`apps/web/src/app/api/payments/webhook` (service_role, no session) both call
`apps/web/src/lib/applyPaymentCapture.ts` — the single idempotent function that
grants entitlement (`RULES.md §19`).

## Import pipeline

`packages/shared/src/logic/institutions.ts` registers supported banks/brokers
with a confidence tier (`verified` / `partial` / `heuristic`). Column-mapping
resolution (`columnHeuristics.ts`) and statement self-reconciliation against the
file's own running balance (`bankStatementImport.ts`, `brokerImport.ts`) are
separate, testable units (`RULES.md §9`).

## Entitlements

`packages/shared/src/config/tierConfig.ts` is the single source of truth for
branding, pricing, free-tier limits, and `FEATURE_GATES`.
`packages/shared/src/logic/entitlements.ts`'s `resolveEffectiveTier()`
recomputes the user's tier live on every check (`RULES.md §5`).

## PDF / report export

Table-driven via `jsPDF` + `jspdf-autotable` on web (`RULES.md §4`), and
`expo-print` (PDF) / `papaparse` (CSV) on mobile — never a DOM screenshot.

## Monorepo

pnpm workspaces + Turborepo: `apps/web`, `apps/mobile`, `packages/shared`.
`turbo.json` fans `dev` / `build` / `lint` / `typecheck` / `test` out per
workspace.

## Design system

`../DESIGN.md` is the authoritative design system (tokens, liquid glass,
motion, sentence case — supersedes `../UI_SPEC.md` where they disagree).
`../AGENTS.md` + `../.agents/skills/{ui-design,ui-states,ui-cards,anti-slop,ui-audit}/SKILL.md`
govern UI workflow, 5-state handling, card geometry, anti-slop bans, and audits.
