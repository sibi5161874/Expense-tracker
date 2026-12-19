# AGENTS.md

## Tech Stack
- Next.js 16 (App Router) + React + TypeScript + Tailwind v4 + shadcn/ui (web)
- Expo / React Native + NativeWind (mobile)
- Shared logic/schemas/queries in `packages/shared`

## Design Sources of Truth (in order)
1. `DESIGN.md` — authoritative tokens, liquid glass rules, motion, typography.
2. `UI_SPEC.md` — per-screen composition (where not superseded by DESIGN.md).
3. `.agents/skills/ui-design/SKILL.md` — conventions, shortest flow, spacing, Gestalt, hierarchy, split-road.
4. `.agents/skills/ui-states/SKILL.md` — five mandatory states, validation, optimistic updates, formatting fallbacks.
5. `.agents/skills/ui-cards/SKILL.md` — cards, grids, pricing tiers, media overlays, card-vs-row.
6. `.agents/skills/anti-slop/SKILL.md` — hard bans on 21 AI-slop patterns + 8 copy tells (never ship 2+ together).
7. `.agents/skills/ui-audit/SKILL.md` — full 8-phase UI/UX, Product/R&D, WCAG 2.2 AA, formatting, and persona audit.
8. `docs/features/<name>.md` — user flow + decision signals + state checklist (draft this BEFORE writing UI components).

## Global UI Rules
- Before building, modifying, or reviewing ANY UI component/page, follow `.agents/skills/ui-design/SKILL.md`.
- New feature → draft/check `docs/features/<name>.md` first (persona, core job, happy path, decision signals, split-road states).
- Tokens only: 4px/rem spacing scale, semantic color variables (`--primary`, `--success`, `--warning-subtle`, etc.). No arbitrary px, no raw Tailwind palette classes (`text-emerald-500` is a bug).
- Sentence case everywhere. Never `uppercase` / `tracking-wide` on headings, labels, badges, table heads, nav.
- Money: `font-mono tabular-nums`, Indian grouping (`1,00,000.59`), max 2 decimals, no floating-point artifacts. Compact in cards/charts (`1.23 L`, `4.56 Cr`) with full value on hover/tap; full precision in detail/export.
- Dates in UI: `15 Dec 2026` or relative (`Today`, `2 days ago`); never raw ISO.
- Realistic Indian finance copy — no `Lorem ipsum`, `undefined`, `NaN`, placeholder text. Use real categories, symbols, bank names, amounts (and test long values).
- Minimum viable UI first: solve the single core user action before adding extra sections, borders, decorations.
- Honor conventions (nav top/side, buttons look like buttons, icon meaning, underlined links). Never break a convention for novelty.
- No `transition-all`; animate transform/opacity only; respect `prefers-reduced-motion`.
- Reuse existing primitives (`Card`, `Button`, `Input`, `BottomSheet`, `Dialog`, `Table`, `StatCard`, `AmountText`) — no parallel components.

## UI States & Edge Cases (non-negotiable)
- For any screen, list, form, chart, widget, or modal that fetches or mutates data, follow `.agents/skills/ui-states/SKILL.md`.
- Design all five states: loading, empty, error, overflow, loaded. Loading first.
- Never initialize async collections as `[]` to mean loading — use explicit loading / empty / error / data states (`null` vs `[]` vs `error`).
- Keep flex/grid text containers shrinkable (`min-w-0` / `flexShrink: 1`) so ellipsis/truncation works.
- Optimistic updates allowed only for low-risk reversible actions; never for payments, deletes, or irreversible data clears.
- Every submit button: lock width, inline spinner, block double-submit, keep form input on failure, and pair validation errors with icon + text + color.
- Never render `NaN`, `undefined`, `null`, `"Invalid Date"`, or `1 results` in user UI. Format money Indian-style, ≤2 decimals, compact in cards/charts.

## UI Cards & Grids
- For cards, grids, pricing/comparison blocks, media overlays, and card-vs-row decisions, follow `.agents/skills/ui-cards/SKILL.md` (alongside `ui-design` and `ui-states`).

## Anti-Slop (non-negotiable)
- Before any UI/marketing page, read `.agents/skills/anti-slop/SKILL.md` and run its audit checklist. Never ship 2+ slop patterns together (colored stripes, border-on-every-block, uppercase eyebrows, purple gradients, glass static cards, emoji icons, fake stats/testimonials, identical card grids, motion with no state, light-gray body text, em dash in UI copy, `"✨"` sparkles on AI features).
7. `.agents/skills/ui-audit/SKILL.md` — full 8-phase UI/UX, Product/R&D, WCAG 2.2 AA, formatting, and persona audit.
- Never invent proof (stats, testimonials, logos, user counts). Missing real material → remove the element, leave a `TODO`.
- Brand decisions in `DESIGN.md` win over this list where they are deliberate (e.g., fixed `1rem` radius, brand purple as SOLID accent, glass on allowed overlays, Orbling mascot).

## UI Audit & User-Testing
- For comprehensive or pre-release UI/UX, Product/R&D, WCAG 2.2 AA, i18n, and formatting audits, follow `.agents/skills/ui-audit/SKILL.md` (or `vibe-starter/prompts/ui-audit.md`).
- Audits are strictly read-only during Phases 0–5; never edit code until `audit/05_fix_plan.md` is approved. Every finding requires screenshot, measured px, contrast ratio, or `file:line` evidence.
