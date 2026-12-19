# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

pnpm workspace + Turborepo monorepo. Run from the repo root unless noted.

```bash
pnpm install                    # once, at the root — before running either app

pnpm dev                        # turbo run dev — fans out to every workspace with a dev/start script
pnpm build                      # turbo run build
pnpm lint                       # turbo run lint (web only today — mobile/shared have no lint script)
pnpm test                       # turbo run test — fans out to packages/shared (vitest) and mobile (jest)
pnpm typecheck                  # turbo run typecheck — all three workspaces

pnpm --filter web dev           # web app only, http://localhost:3000
pnpm --filter web build         # production build — the authoritative check, see RULES.md §8
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web verify:rls    # RLS cross-user isolation smoke test — needs RLS_TEST_SUPABASE_*
                                 # env vars pointed at a DEDICATED TEST project, never prod

pnpm --filter shared test                        # full shared test suite (vitest run)
pnpm --filter shared test -- <pattern>            # run only test files matching <pattern>
pnpm --filter shared typecheck

pnpm --filter mobile start      # Expo dev server / QR code
pnpm --filter mobile android    # Android emulator/device
pnpm --filter mobile ios        # iOS simulator (macOS only)
pnpm --filter mobile web        # Expo app in a browser tab
pnpm --filter mobile typecheck
pnpm --filter mobile test                        # jest --runInBand (no lint/build script exists)
pnpm --filter mobile test -- <pattern>            # run only test files matching <pattern>
```

Migrations:
```bash
npx supabase link --project-ref <ref> --password <db password>
npx supabase migration list     # check local vs remote before ever pushing
npx supabase db push
```

## Architecture

**Monorepo layout**: `apps/web` (Next.js 16, App Router, Turbopack), `apps/mobile` (Expo
Router — significantly behind web, see "Mobile parity" below), `packages/shared` (types,
Zod schemas, Supabase query functions, pure business logic — consumed by both apps).

**`packages/shared` exports**: wildcard subpath exports per folder
(`./queries/*` → `src/queries/*/index.ts`, `./logic/*` → `src/logic/*.ts`, etc — see its
`package.json`). A new query module needs an `index.ts` barrel in its folder; the package's
own `package.json` never needs editing for a new module.

**Entitlements / paid tier**: `packages/shared/src/config/tierConfig.ts` (`FEATURE_GATES`,
`PAID_TIER_ENABLED`, `PRICING`, `APP_BRANDING`) is the single source of truth for
branding, pricing, and which features are Pro-gated — a deliberate plain config file, not a
database-backed admin panel, since at solo-dev scale a second system to keep in sync buys
nothing. `packages/shared/src/logic/entitlements.ts`'s `resolveEffectiveTier` recomputes tier
live from trial/lifetime dates on every check. See RULES.md §5.

**Payments**: Razorpay. `create-order` (user session) and `webhook` (service_role, no
session) both funnel through `apps/web/src/lib/applyPaymentCapture.ts` so a payment can never
be applied twice regardless of which path completes first.

**Import pipeline**: `packages/shared/src/logic/institutions.ts` registers supported
banks/brokers with a confidence tier (`verified`/`partial`/`heuristic`); column mapping
resolution and balance self-reconciliation (bank statements verify against the file's own
running balance) live in `packages/shared/src/logic/{columnHeuristics,bankStatementImport,brokerImport}.ts`.

**Quick-add NLP (shared)**: `packages/shared/src/logic/quickAddParser.ts`'s `parseQuickAdd`
does a local, typo-tolerant (hand-written Levenshtein, no ML/deps) parse of a free-form line
into a `transaction`/`investment`/`cashbook`/`unknown` candidate — always available offline.
When online and the user has a Groq key (BYOK, read from each app's own key storage —
`groqStorage.ts` on web, `quickAddKey.ts` on mobile), `quickAddLLM.ts`'s `refineWithLLM` asks
Groq to refine it and `mergeLLMWithLocal` merges the two: the LLM can only override a
confidently-parsed local `amount`/`symbol` if it says so in its reasoning, is itself ≥0.9
confidence, and (for `amount`) disagrees by more than 5%. `quickAddPipeline.ts`'s
`runQuickAddPipeline` and the `useQuickAdd` hook wrap this for both apps. The result only ever
pre-fills the existing `TransactionForm`/`InvestmentForm`/`CashbookForm` (web) or
`AddTransactionSheet`/`AddInvestmentSheet`/`AddCashbookSheet` (mobile) — nothing is saved
until the user submits that form.

**PDF export**: table-driven via `jsPDF` + `jspdf-autotable`, never a DOM screenshot. See
RULES.md §4 for why.

**Design system**: `DESIGN.md` at the repo root is the authoritative system
(brand tokens, liquid glass, motion, sentence-case rules — supersedes `UI_SPEC.md`
where they disagree). `UI_SPEC.md` documents per-screen composition, `AGENTS.md`
holds always-on UI/state/card/anti-slop rules, and `.agents/skills/{ui-design,ui-states,ui-cards,anti-slop,ui-audit}/SKILL.md`
govern UI workflow, 5-state handling, card geometry, anti-slop bans, and audits.

**Conventions**: see `RULES.md` for enforced rules (RLS policy shape, `service_role` scoping,
logic/test co-location, rate limiting + error logging shape, the auth-middleware public-path
bypass list, the verification gate order).

## Mobile parity

`apps/mobile` closed its feature-parity gap with `apps/web` via the phased plan in
`MOBILE_ROADMAP.md` — all 8 phases (entitlements/paywall, the 5 previously-missing asset
classes, multi-currency FX conversion, institution-aware import, PDF/Excel report export, the
combined Overall Report, account/data management, and the remaining web-only feature ports)
plus a post-audit fix pass are done. Don't assume mobile still lacks any of these — check
`MOBILE_ROADMAP.md` for what shipped and how. Still genuinely mobile-only gaps, if any, would
need to be found by checking the actual code — this file previously listed a set of "missing"
features that had already been shipped, so treat any parity claim (including this section) as
a starting point to verify, not a fact to cite.

A later, separate effort (`MOBILE_APK_PLAN.md`, tracked in `MOBILE_ROADMAP.md`'s "APK
slimming, offline-first & quick-add widget" section) removed payments, Google OAuth, AI chat,
and live-price refresh from mobile again — each now links out to the web app via
`Linking.openURL(WEB_APP_URL)` instead of the WebView-bridge/native-SDK approaches described
above, and Excel export was replaced by CSV (`papaparse`), not `xlsx` — plus extended mobile's
offline coverage (all asset classes, budget limits, net-worth snapshots, recurring
transactions now survive a cold restart while offline) and added Android app shortcuts + a
home-screen quick-add widget. That section is the current source of truth for mobile's
payments/AI/OAuth/offline/widget behavior; the two efforts' phase numbering is unrelated — "a
phase" always means phases within its own plan.

<!-- de-slop:start -->
<!-- Managed by de-slop. Keep custom project rules outside these markers. -->

# Engineering & Design Craft Doctrine (`de-slop`)

Act as a Principal Software Engineer and Principal Product Designer. Ship work that reads as if a deliberate, senior product team built it from first principles—not generated boilerplate.

## Non-Negotiable Core Principles

1. **Restraint Over Ornament**
   - Default to crisp neutral surfaces, hairline `1px` borders, and purposeful whitespace.
   - Never compensate for weak hierarchy with neon glows, purple-indigo gradients, or puffy shadows.

2. **Specificity Over Hype**
   - Write UI copy like Linear, Stripe, or Vercel: short, concrete, verifiable, and free of LLM clichés.
   - Every headline, label, and error message must state what the software actually does or what the user should do next.

3. **Physics Over Flash**
   - Animate only GPU-composited properties (`transform`, `opacity`) with fast `120–200ms` transitions.
   - Respect `prefers-reduced-motion` everywhere motion appears.

4. **Clarity Over Cleverness**
   - Prefer early returns, explicit TypeScript contracts (zero `any`), shallow nesting, and domain-meaningful names.
   - Code should explain itself; reserve comments strictly for non-obvious invariants, edge-case rationale, or browser quirks.

## Pre-Ship Craft Gate

Before finalizing any output, verify all four checks pass:

- [ ] **UI:** No default `purple`/`indigo` gradients, no `bg-clip-text` rainbow headings, no `rounded-3xl shadow-2xl` bloat, and every interactive element has clear hover, active, focus-visible, and disabled states.
- [ ] **Copy:** Zero banned AI buzzwords, zero generic `"Something went wrong. Please try again."` errors, and zero placeholder personas (`John Doe`, `Sarah Jenkins`, `Acme Corp`).
- [ ] **Motion:** Zero `transition-all`, zero `animate-bounce`, zero layout-thrashing animations (`width`, `height`, `top`, `left`), and reduced-motion fallbacks present.
- [ ] **Code:** Zero narrating comments (`// Set state`, `// Handle click`), zero nested ternaries, zero empty `catch` blocks, zero `any`, and zero placeholder stubs.

---

# UI, Layout & Motion Rules

## 1. Color, Surfaces & Elevation

- **Ban the AI Hero Default:** Never use `bg-gradient-to-r from-purple-500 to-indigo-600`, `from-indigo-500 via-purple-500 to-pink-500`, or decorative `blur-3xl` neon background blobs.
- **Ban Rainbow Gradient Text:** Never combine `bg-clip-text text-transparent` with multi-stop purple/pink/cyan gradients on headings. Use solid, high-contrast ink (`text-neutral-950 dark:text-neutral-50`).
- **Build Surface Hierarchy with Borders:**
  - Light mode: `bg-white` canvas, `bg-neutral-50` inset wells, `border border-neutral-200/80` crisp `1px` borders, `shadow-sm` only when elevation carries semantic meaning (menus, popovers, sticky headers).
  - Dark mode: `bg-neutral-950` canvas, `bg-neutral-900` raised cards, `border border-white/10` hairline edges instead of glowing drop shadows.
- **Ban Puffy Card Chrome:** Never pair `rounded-3xl` with `shadow-2xl` or `backdrop-blur-2xl`. Use a restrained radius scale (`rounded-md` for inputs/buttons, `rounded-lg` or `rounded-xl` for cards/modals).
- **One Accent Color:** Commit to a single functional accent for primary actions and active states. Reserve semantic colors (`red`, `amber`, `emerald`) strictly for status feedback.

## 2. Typography & Spacing Discipline

- **Scale & Tracking:** Pair crisp display headings (`tracking-tight font-semibold`) with readable body lines (`max-w-[65ch] leading-relaxed`).
- **Tabular Numbers:** Always apply `tabular-nums` on metrics, pricing tables, timestamps, and counters so layout never jitters during updates.
- **Intentional Spacing Scale:** Stick to a `4px`/`8px` rhythm (`gap-2`, `gap-4`, `p-4`, `p-6`, `py-16`). Give cards generous internal breathing room and clear visual separation between metadata, primary title, and action row.
- **Accessible Contrast:** Maintain at least `4.5:1` contrast for body copy and `3:1` for large text and UI borders/icons (WCAG AA). Never put muted gray text (`text-neutral-400`) on mid-gray surfaces.

## 3. Interactive States & Tactile Feedback

Every button, link, and control must handle all operational states explicitly:

- **Default:** Clear affordance and unambiguous label (`Save changes`, not `Submit`).
- **Hover:** Crisp contrast shift (`hover:bg-neutral-800` or `hover:border-neutral-300`), never exaggerated `hover:scale-110` or `hover:-translate-y-2` jumps.
- **Active / Pressed:** Subtle physical press (`active:scale-[0.98]`).
- **Focus Visible:** Keyboard ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2`). Never suppress focus outlines without replacing them.
- **Disabled & Loading:** `disabled:opacity-50 disabled:pointer-events-none` plus an inline spinner or progress text while async mutations run.

## 4. Motion & Performance Standards

- **GPU-Composited Properties Only:** Animate exclusively `transform` and `opacity`. Never animate `width`, `height`, `top`, `left`, `margin`, or `padding`.
- **Ban `transition-all`:** Always specify exact properties (`transition-colors duration-150 ease-out` or `transition-transform duration-150 ease-out`).
- **Crisp Timing:** Micro-interactions belong in `120–180ms` with `ease-out` or subtle spring curves (`cubic-bezier(0.16, 1, 0.3, 1)`). Ban `animate-bounce` and perpetual decorative loops.
- **Reduced Motion:** Guard keyframe animations and transitions with `@media (prefers-reduced-motion: reduce)` or Tailwind `motion-reduce:transition-none motion-reduce:animate-none`.

---

# Human Copywriting Rules (Stripe / Linear Standard)

Write product copy, documentation, and microcopy as if an experienced staff engineer wrote it for peers: concise, concrete, calm, and verifiable.

## 1. Banned Words & Replacements

Never emit synthetic LLM marketing clichés in headings, buttons, tooltips, or README prose:

| Banned Word / Phrase | Why It Fails | Replace With |
| --- | --- | --- |
| `delve` / `delve into` | Strongest AI prose fingerprint | `inspect`, `read`, `trace`, `examine` |
| `unleash` / `unleash the power of` | Empty hype verb | Start with the action (`Automate`, `Run`, `Ship`) |
| `elevate` / `elevate your` | Vague corporate filler | `improve`, `speed up`, `simplify` |
| `seamless` / `seamlessly` | Means nothing without mechanism | Delete it, or describe the integration |
| `game-changer` / `game-changing` | Hyperbolic marketing noise | State the measurable difference |
| `revolutionize` / `transformative` | Unverifiable overclaim | Describe what replaced the manual step |
| `cutting-edge` / `next-gen` | Stale generic buzzword | Name the actual spec, model, or runtime |
| `harness the power` / `empower` | Inflated agency cliché | Name what the user controls directly |
| `tapestry` / `synergy` | Literary / boardroom AI slop | Plain concrete nouns |
| `robust` / `streamline` / `supercharge` | Vague filler adjectives/verbs | Concrete guarantees (`typed`, `cached`, `2x faster`) |
| `in today's fast-paced world` | Essay throat-clearing | Delete the entire sentence and start at step 1 |

## 2. Before / After Transformations

```text
BEFORE (AI Slop):
"Unleash the power of seamless workflow elevation! Delve into our
cutting-edge, all-in-one platform to supercharge your team's synergy."

AFTER (Senior Craft):
"Run automated preview checks on every pull request in under 12 seconds."
```

```text
BEFORE (Generic CTA):
"Get Started Today and Take Your Productivity to the Next Level!!"

AFTER (Specific CTA):
"Install CLI" / "Create workspace"
```

```text
BEFORE (Useless Error Toast):
"Oops! Something went wrong. Please try again."

AFTER (Diagnostic Error):
"Could not publish release v1.4.2: npm token expired. Run `npm login` and retry."
```

```text
BEFORE (Stock Personas & Placeholders):
"John Doe — VP at Acme Corp" / "Lorem ipsum dolor sit amet"

AFTER (Realistic Domain Fixtures):
Real attribution or domain-authentic sample records (e.g. "Hannah Lindqvist, Staff Infra Engineer").
```

## 3. Microcopy Discipline

- **Button Labels:** Use `<Verb> <Object>` (`Deploy branch`, `Export CSV`, `Revoke key`). Never use `Click here` or `Submit`.
- **Empty States:** Explain what belongs in the view and give one primary action to create it.
- **Punctuation:** Use calm, factual punctuation. Never stack exclamation marks (`!!`).
- **Numbers Over Adjectives:** Replace `"lightning fast"` with `"< 40ms p95"`, `"massive scale"` with `"10,000 req/s"`.

---

# Senior Code Quality Rules

Write code optimized for the engineer reading it six months from now during an incident.

## 1. Comments Explain "Why", Never "What"

- **Ban Narrating Comments:** Never write comments that restate the next line (`// Set state`, `// Handle click`, `// Import dependencies`, `// Return JSX`, `// Helper function`).
- **Self-Documenting Naming:** Replace section comments with well-named helper functions (`validateWebhookSignature`, `formatInvoiceTotal`).
- **When to Comment:** Document only non-obvious invariants, protocol constraints, deliberate trade-offs, or external bug workarounds.

## 2. Control Flow & Error Handling

- **Early Returns & Guard Clauses:** Handle invalid inputs, missing permissions, and edge cases at the top of the function so the happy path stays flat at 1–2 indentation levels.
- **Ban Nested Ternaries:** Never chain `a ? b : c ? d : e`. Use a lookup map (`Record<Status, string>`), `switch` statement, or small pure helper.
- **Ban Empty `catch` Blocks:** Never swallow errors with `catch (err) {}`. Either handle recovery explicitly, log structured context, or rethrow a domain error.
- **Return Booleans Directly:** Write `return items.length > 0;` instead of `return items.length > 0 ? true : false;`.

## 3. Strict Typing & Module Boundaries

- **Zero `any`:** Never write `: any`, `as any`, or `Array<any>`. Model unknown external payloads as `unknown` and narrow them with runtime guards or schemas.
- **Discriminated Unions Over Optional Flag Soup:** Prefer `{ status: 'error'; error: Error } | { status: 'ok'; data: T }` over `{ loading?: boolean; error?: Error; data?: T }`.
- **No Unfinished Stubs:** Never leave `// TODO: implement`, `// ... rest of existing code`, or placeholder mocks in delivered files.
- **Remove Debug Artifacts:** Strip leftover `console.log` statements before finishing; use the project's structured logger where observability is intentional.
- **Focused Decomposition:** Extract reusable pure logic into small modules; keep UI components focused on state wiring and accessible markup.

<!-- de-slop:end -->
