# Session state — "where I left off"

Update this at the end of every work session. Keep it short — this is a
pointer, not a diary. Old entries can be trimmed once they're no longer useful.

## Current state (Updated 2026-12-18)

- **Branch:** `ui/ocean-slate-minimal`.
- **Shipped Tasks (2026-12-18):**
  - Added 3-layer UI skill stack + anti-slop guardrails + feature spec template + `vibe-starter/` wiring:
    - Updated root `AGENTS.md` with KashMap-tuned always-on UI, state, card, and anti-slop rules.
    - Created `.agents/skills/ui-design/SKILL.md` (conventions, shortest flow, spacing, Gestalt, hierarchy, split-road, inclusive & usability-test audit).
    - Created `.agents/skills/ui-states/SKILL.md` (5 mandatory states `null`/`[]`/`error`/overflow/loaded, anti-blink, form lock, accessible validation, defensive Indian formatting, KashMap state examples).
    - Created `.agents/skills/ui-cards/SKILL.md` (card vs row, radii/padding/subgrid geometry, truthful fallbacks, pricing trust copy, KashMap card rules).
    - Created `.agents/skills/anti-slop/SKILL.md` (21 AI-slop pattern bans + 8 TeneX copy tells + KashMap-specific bans & grep checks).
    - Created `docs/features/_TEMPLATE.md` for pre-UI feature flow/state specs.
    - Wired into `vibe-starter/` (`manifest.json`, `bootstrap.md`, `README.md`, and `prompts/ui-task.md`).
- **Previously Shipped (2026-12-14):**
  1. **Nested Navigation Stack & Back Behavior (`apps/mobile`)** — 4 tab screens in `(tabs)/` with `backBehavior="history"`, `(app)/_layout.tsx` `<Stack>`.
  2. **Universal Quick-Add on Center "+" FAB & Mobile Web Orbling Placement** — `UniversalQuickAddSheet.tsx`, `MobileHeader.tsx` Orbling placement.
  3. **Safe Area, Keyboard Avoidance & Modal/Sheet Sizing (`apps/mobile`)** — `quick-add` `transparentModal`, `useSafeAreaInsets`, `KeyboardAvoidingView`, dynamic `maxHeight`.
  4. **Pull-to-Refresh & Scroll Bounce Polish** — `usePullToRefresh.ts`, `bounces={false}` on static/form screens.
  5. **Floating Toast & Non-Shifting Offline Banner** — `OfflineBanner.tsx` floating overlay, `ToastContext.tsx`.
- **Verification note:**
  - Docs-only change pushed via GitHub API; no runtime code modified. `pnpm --filter mobile typecheck`, `pnpm --filter mobile test`, and `pnpm --filter web typecheck && pnpm --filter web lint` remain pending in CI / Node environment for the 2026-12-14 mobile changes.

## Next action

- Run `pnpm --filter mobile typecheck`, `pnpm --filter mobile test`, and `pnpm --filter web typecheck && pnpm --filter web lint` in CI or a Node environment, then smoke-test on Android device.
- Use `vibe-starter/prompts/ui-task.md` when auditing or refining UI screens under `ui/ocean-slate-minimal`.
