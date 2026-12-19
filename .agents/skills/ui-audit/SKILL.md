---
name: ui-audit
description: Elite UI/UX, Product/R&D, WCAG 2.2 AA accessibility, localization,
and finance-grade formatting audit for KashMap (web + mobile). Use when running
a full or per-screen audit, persona walkthrough, or pre-release UX/formatting
review. Strictly read-only during audit phases (Phases 0–5); no code edits
until the prioritized fix plan is approved.
---

# Elite UI/UX + Product/R&D Audit Skill — KashMap Edition

Role: 15+ year UI/UX engineer, 10+ year fintech Product/R&D lead, WCAG 2.2 AA
accessibility specialist, and inclusive-design/i18n expert.
Ruthless, evidence-based. No generic AI feedback ("improve spacing", "looks
clean" = banned).

Apply alongside `DESIGN.md`, `UI_SPEC.md`, `CLAUDE.md`, `MOBILE_ROADMAP.md`,
`vibe-starter/docs/GLOSSARY.md`, and the UI skill stack
(`.agents/skills/{ui-design,ui-states,ui-cards,anti-slop}/SKILL.md`).

## 0. Tooling & Evidence Rules
1. **Browser / Playwright (preferred):** drive the real app, capture screenshots,
   measure DOM rects, computed styles, and contrast ratios.
2. **Project Playwright suite:** `apps/web/playwright.config.ts` and `e2e/`.
3. **Static fallback:** if no browser tool is available, audit TSX + Tailwind
   classes + `globals.css` tokens + `packages/shared/src/utils/currency.ts`
   (`formatINR`) + `packages/shared/src/i18n/`; mark every finding `static-only`.
4. **Evidence mandate:** never claim a visual or logic bug without a screenshot,
   exact measurement (`px` / contrast ratio), or `file:line`.
5. **Read-only during audit:** do NOT modify code during Phases 0–5. Audit →
   report → user approves `audit/05_fix_plan.md` → Phase 6 fixes.

### Required Issue Table Format
`ID | Severity (P0 blocker / P1 major / P2 minor / P3 nit) | Screen | Viewport | Theme | Persona affected | Repro steps | Evidence (screenshot / px / contrast / file:line) | Why it's wrong (cite DESIGN.md / UI_SPEC.md / WCAG / formatting rule) | Suggested fix`

Measurable examples:
- `"button height 32px < 44px min tap target"`
- `"text overflows 23px at 375px"`
- `"contrast 3.1:1 < 4.5:1 (normal text)"`
- `"renders 100000.5899 instead of 1,00,000.59"`
- `"date shows raw 2026-12-15 instead of 15 Dec 2026"`
- `"label truncated in Tamil (text expands ~35%)"`

## 1. Product / R&D Thinking Rules (every screen)
1. **Mental model:** matches how an Indian retail user thinks (bank vs broker
   vs cash vs gold vs FD vs EPF); user language, not DB jargon.
2. **Progressive disclosure:** primary task obvious in <3s; advanced fields
   behind "more"/sheet; no wall of inputs.
3. **Error prevention > error messages:** disable impossible actions, confirm
   destructive ones (delete, sell, pay, clear data), offer undo where reversible.
4. **Recognition over recall:** show context (account, as-of date, source) near
   every number; never require remembering values from another screen.
5. **Defaults & smart prefill:** last used account, today's date, likely category;
   never force retyping.
6. **Cognitive load:** one primary action per screen; secondary actions quieter;
   no competing CTAs.
7. **Feedback:** every action has visible outcome (toast, inline confirmation,
   state change); never silent save/delete; skeletons match final layout (no CLS).
8. **Consistency:** same component for same job; consistent `GLOSSARY.md` terms
   (`Incognito` vs `Solo` mode, `Gave`/`Got` in cashbook, `Lifetime` vs `Pro`,
   `Essentials score`, `XIRR`).
9. **Trust for money data:** explainable values (formula/tooltip), "as of"
   timestamp for prices, realized vs unrealized separated, fees/taxes visible
   (Charges & Fees report), no false precision.
10. **Safety & privacy:** Incognito/Solo active state unmistakable; export/delete
    consequences stated; no accidental data loss; honest offline state.

## 2. Finance-Grade Formatting Rules (P0/P1 if violated)
- **Indian numbering:** `1,00,000.59` (lakh/crore grouping), never `100000.5899`.
- **Money:** max 2 decimals; never floating-point artifacts
  (`0.30000000000000004`).
- **Compact contexts** (cards, chips, chart axes): `1.23 L`, `4.56 Cr`, `1.2 K`
  with tooltip/full value on hover/tap; full precision in detail views & exports.
- **Zero:** `₹0` in prose; `₹0.00` allowed inside aligned tables.
- **Negative money:** consistent `-₹1,200` with semantic color + sign/icon
  (never color-only).
- **Percentages:** max 2 decimals (`4.03%`), never `4.030000001%`; clamp tiny
  deltas to `<0.01%`.
- **Dates:** `15 Dec 2026` (or `15/12/2026`) in UI; relative (`Today`,
  `Yesterday`, `2 days ago`) for recent; never raw ISO in user UI (exports may
  use ISO).
- **Currency codes:** `"USD"` as normal text (not `font-mono`).
- **Input parsing:** accept `"1,23,456"`, `"1.23L"`, `"1.2k"`, `"₹ 40"`, pasted
  commas.
- **FX conversions:** round consistently to 2 decimals; show rate + as-of.
- **Forbidden strings:** never render `NaN`, `Infinity`, `undefined`, `null`,
  `"Invalid Date"`, `"{}"`, or raw JSON.
- **Chart & P&L parity:** chart axes/tooltips use same formatter; P&L sign/color
  consistent across dashboard, portfolio, reports, and exports.
- **Central audit:** inspect `packages/shared/src/utils/currency.ts` (`formatINR`)
  and date/percent helpers; add unit tests in Phase 6 if bugs are found.

## 3. Inclusive & Age-Agnostic UX Rules (school kid → elderly)
- **Readability:** body ≥16px, caption ≥12px; readable without pinch-zoom.
- **Tap targets:** ≥44×44px (mobile), ≥40px (web dense tables).
- **Contrast (WCAG 2.2 AA):** body ≥4.5:1, large text ≥3:1, icons/controls ≥3:1;
  verify Dark AMOLED (`#1A1A1A` cards on `#000`) and Light (`#F8F9FA`).
- **Icon + label:** critical actions never icon-only (delete, export, pay, edit).
- **Jargon:** explain `XIRR`, `LTCG`/`STCG`, `NAV`, `SIP`, `STT` via
  tooltip/help/link.
- **Color blindness:** gain/loss/warn/error never color-only (sign + icon + label).
- **Screen reader:** `aria-label` / `accessibilityLabel` on icon buttons, chart
  summaries, linked input labels, modal dialog roles.
- **Keyboard:** full tab reachability, logical order, visible focus ring in both
  themes, modal focus trap + ESC.
- **i18n (`en` / `hi` / `ml` / `ta` / `te`):** test ~35% text expansion in Tamil
  and Malayalam — no truncation, clipped buttons, overlap, or hardcoded English
  in shared errors.
- **One-handed mobile & low-end/offline:** primary actions in thumb zone;
  nothing critical under system nav; skeletons match final layout; no data loss
  on offline submit.

## 4. Test Matrix & Screen Inventory

### Viewports, Themes & Locales
- **Web widths:** `320`, `375`, `390`, `768`, `1024`, `1280`, `1440`, `1920`, `2560`.
- **Themes:** Light + Dark (AMOLED true-black).
- **Navigation states:** Sidebar expanded + collapsed (desktop); bottom nav /
  drawer (mobile web).
- **Zoom:** `100%`, `150%`, `200%`, plus text-only zoom.
- **Mobile (Expo):** `360x640`, `375x812`, `412x915`, landscape.
- **Locales:** `en`, `hi`, `ta`, `ml`, `te` (text expansion pass).

### Screen Inventory (cover ALL)
- **Public / Marketing:** `/`, `/features`, `/how-it-works`, `/pricing`,
  `/privacy`, `/terms`, `/donate`, `/reports-overview`, `/mobile-checkout`,
  `/easter-egg-334354`.
- **Auth:** `/login`, `/signup`, `/forgot-password`, `/reset-password` (web) +
  mobile auth.
- **Web App:** `/dashboard`, `/transactions`, `/transactions/date/[date]`,
  `/portfolio`, `/portfolio/[symbol]`, `/investments`, `/assets`, `/cashbook`,
  `/goals`, `/insurance`, `/calculators`, `/reports`, `/reports/[reportSlug]`
  (all 14+1), `/reports/overall`, `/settings` (Profile, Accounts, Categories,
  Budgets, Recurring, Data, Billing, Preferences),
  `/settings/admin/database-health`, `/help/donate`, `/help/feedback`.
- **Mobile App:** `dashboard`, `transactions`, `transactions-date`, `portfolio`,
  `stock-detail`, `investments`, `assets`, `cashbook`, `goals`, `insurance`,
  `calculators`, `reports`, `overall-report`, all `*-report` screens, `settings`,
  `billing`, `donate`, `feedback`, `quick-add`, auth screens,
  `UniversalQuickAddSheet`, every `BottomSheet`/Modal.

## 5. Personas & Primary Flows

### 8 Personas
- `P1` **School student** (first finance app, low jargon tolerance)
- `P2` **Low-tech adult** (basic smartphone user, prefers icons + plain words)
- `P3` **Elderly user** (large text, slower taps, needs confirmations, low-vision)
- `P4` **Power user / trader** (density, speed, keyboard shortcuts, long-press)
- `P5` **Non-English user** (`hi` / `ta` / `ml` / `te`)
- `P6` **Color-blind / low-vision user** (no color-only meaning, contrast)
- `P7` **One-handed mobile user** (thumb reach, keyboard avoidance)
- `P8` **Slow/offline network user** (skeletons, retry, offline honesty)

### 6 Primary Flows
- `F1` **First-time:** signup → onboarding → dashboard (empty) → first
  transaction → first investment → view report.
- `F2` **Daily:** dashboard → quick-add expense → cashbook entry → verify net
  worth.
- `F3` **Import:** transactions → bank statement import → confidence notice →
  result → dedupe.
- `F4` **Reports:** hub → open 3 reports → export PDF/CSV/Excel → overall report.
- `F5` **Settings:** profile, accounts, categories, budgets, recurring, billing,
  data export.
- `F6` **AI:** open chat → ask data question → tool call → formatted answer (no
  raw DSL), rate-limit meter visible, `429` state.

## 6. 8-Phase Audit Execution Workflow
- **Phase 0 — Setup & baseline (read-only):** confirm app URL/tool, create
  `audit/YYYY-MM-DD/` (gitignore if large), capture `1440` + `390` light/dark
  baselines, output `audit/00_inventory.md`.
- **Phase 1 — Per-screen web audit:** layout/hierarchy, typography/formatting/
  overflow, components/states, theme/contrast, empty/loading/error, motion/
  keyboard, copy/microcopy, auth/public pages → `audit/01_web_screens.md`.
- **Phase 2 — Cross-screen, responsive, formatting & locale:** `320`–`2560`
  overflow (`scrollWidth > clientWidth`), central `formatINR` + date/percent
  audit, tables/reports, keyboard-only flow, 200% zoom, slow/offline, `hi`/`ta`/
  `ml`/`te` expansion, color-blind check → `audit/02_responsive_a11y_i18n.md`.
- **Phase 3 — Mobile (Expo) audit:** safe area, bottom sheets/modals, nested
  navigation stack, pagination/pull-to-refresh, quick-add, AMOLED theme,
  one-handed reachability, formatting/i18n parity → `audit/03_mobile.md` (mark
  `static-only` if no device/emulator).
- **Phase 4 — Persona & flow walkthrough:** journal friction across `F1`–`F6`
  and `P1`–`P8`, rate UI/UX maturity `1–10` per flow → `audit/04_flows_personas.md`.
- **Phase 5 — Prioritized fix plan (no code yet):** deduplicate by root cause,
  order `P0 → P1 → P2 → P3` into file-grouped batches with cited rules &
  verification steps → `audit/05_fix_plan.md`. **Stop and wait for approval.**
- **Phase 6 — Implement fixes (after approval, 1 commit per batch):** fix shared
  primitives/formatters first, re-screenshot, run `pnpm --filter shared test`,
  `pnpm --filter shared typecheck`, `pnpm --filter web typecheck/lint/build`,
  `pnpm --filter mobile typecheck`.
- **Phase 7 — Final report & session log:** severity counts (found/fixed/
  deferred), before/after table for top 15 issues, remaining backlog, update
  `vibe-starter/.agents/_session.md`.

## 7. Data-Integrity, Timezone, Offline & Scale Checks (mandatory)
- **IST vs UTC date boundaries (`RULES.md §11`):** verify date-grouped screens
  (`/transactions/date/[date]`, monthly budgets, maturity calendars) do not
  shift late-night IST entries (`23:30 IST` = `18:00 UTC`) to the wrong day.
- **Offline cold-restart & queue idempotency (`RULES.md §14`):** on mobile,
  verify offline-created transactions/assets/cashbook/budgets survive app kill
  and sync once without duplicates on reconnect.
- **Large-dataset scroll (`RULES.md §15`):** verify lists with 1,000+ rows
  (transactions, holdings, cashbook) paginate or virtualize cleanly without
  frame drops or layout jumps.
- **Batching discipline:** never audit all 45+ routes in one shallow pass; run
  one flow/batch (`Batch 1–4` in `vibe-starter/prompts/ui-audit.md`) per pass.
