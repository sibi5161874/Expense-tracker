# STATUS.md — What's Shipped, What's Open

Snapshot as of 2026-12-19. Update this when something material changes — a
feature ships, a flag flips, parity shifts. Keep `.agents/_session.md` for
session-to-session detail; keep this for the slower-moving picture.

## Shipped

- **Web (`apps/web`):** Primary, most complete surface: dashboard, cashbook,
  transactions, assets (14 schemas / 13+ classes), investments/portfolio, goals,
  insurance, reports, calculators, settings, Orbling AI chat, Razorpay billing.
- **Mobile (`apps/mobile`) on `ui/ocean-slate-minimal`:**
  - Feature parity closed via `MOBILE_ROADMAP.md` (8 phases + post-audit fix pass).
  - APK slimming & offline-first (`MOBILE_APK_PLAN.md`): payments, Google OAuth,
    AI chat, and live-price refresh link out to web (`Linking.openURL`); CSV
    export uses `papaparse`; offline storage covers all asset classes, budget
    limits, net-worth snapshots, and recurring transactions across cold restarts;
    Android app shortcuts + quick-add widget added.
  - Navigation & UX polish: nested `<Stack>` + `<Tabs>` (`backBehavior="history"`),
    center `"+"` `UniversalQuickAddSheet`, safe-area/keyboard modal sizing,
    `usePullToRefresh`, floating `OfflineBanner` & `ToastContext`, Google Play
    store assets (`store-assets/google-play/`).
- **Payments infrastructure:** Razorpay create-order/verify/webhook
  (`applyPaymentCapture.ts`) is built, currently dormant (`PAID_TIER_ENABLED = false`
  in `tierConfig.ts` — app runs free until enabled).
- **Report registry:** `ENABLED_REPORT_SLUGS` in `tierConfig.ts` controls which
  defined report slugs are exposed (`ALL_REPORTS_ENABLED` is the escape hatch).
- **UI & Vibe-Coding Docs:** `RULES.md`, `DESIGN.md`, `AGENTS.md`, and
  `.agents/skills/{ui-design,ui-states,ui-cards,anti-slop,ui-audit}/SKILL.md`
  are wired into `vibe-starter/`.

## Known soft spots (not bugs, just things to be aware of)

- `easter-egg-334354` is a hidden/unlisted route in `apps/web/src/app` —
  intentional, not a leftover to clean up.
- Pricing/limits/gates live in plain code (`tierConfig.ts`), not a
  database-backed admin panel — deliberate at solo-dev scale (`CLAUDE.md`).

## Next

Check `vibe-starter/.agents/_session.md` for the current `"Next action"` before
starting work.
