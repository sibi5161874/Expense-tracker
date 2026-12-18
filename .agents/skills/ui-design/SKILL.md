---
name: ui-design
description: Design, build, and review low-friction, scannable, minimalist UIs using conventions, shortest user flows, split-road clarity, Gestalt grouping, generous spacing, design tokens, and context-driven hierarchy. Use whenever creating, styling, auditing, or refactoring any page, flow, chart, report, modal, or component in KashMap (web or mobile).
---

# UI Design Skill — KashMap Edition

`DESIGN.md` tokens/branding/motion win on conflict. This file governs process, conventions, flow, and judgment. Apply rules IN ORDER.

**Companion skills:**
- `.agents/skills/ui-states/SKILL.md` — five mandatory states, validation, formatting fallbacks (apply to any data-driven screen; design loading first, then empty, error, overflow, loaded).
- `.agents/skills/ui-cards/SKILL.md` — cards, grids, pricing tiers, media overlays, card-vs-row decisions (apply to any card/grid/tile).
- `.agents/skills/anti-slop/SKILL.md` — hard bans on AI-slop patterns and copy tells (run its checklist before finishing any UI).

## 0. Workflow for every UI task
1. **State the one job** of this screen/component in one sentence.
2. **Find existing KashMap patterns** for the same job first; reuse primitives.
3. **Map the shortest happy path** (entry → primary action → done; escape hatch).
4. **Build minimal** (Rule 4). Get it working and scannable.
5. **Refine spacing → hierarchy → tokens → edge cases**.
6. **Self-check** (§10) and, for audits, produce evidence-based issues (§11).
7. When unsure: generate 2–3 layout variants, compare zoomed out, pick one.

## 1. Zero-Friction Conventions (Don't Make Me Think)
- Honor established mental models: top/side navigation, unmistakable buttons, standard icons (magnifying glass = search, pencil = edit, trash = delete, chevron = drill-down), underlined or clearly-styled links.
- Do not break conventions for novelty. If a first-time user has to ask "is this clickable?" or "where is the menu?", simplify.
- Primary actions must appear in the same place across screens (e.g., save CTA always bottom-right in dialogs).
- Google test: would a kid, a teenager, and a grandparent all immediately know what to do on this screen? If not, simplify.

## 2. Simplicity ≠ Emptiness
- Optimize for **scannability**, not bare minimalism. Keep essential decision data visible without cluttering the primary action:
  - Transactions: amount, date, account, category.
  - Investments: symbol, qty, price, P&L, "as of" timestamp.
  - Reports: the headline metric + the date range + export.
  - Cashbook: counterparty, gave/got, amount, due.
- Cap competing CTAs: clear Primary vs Secondary. Remove extra buttons or decorative animations that steal focus.
- Simplicity is a skill, not laziness — it means deciding what to leave out while still delivering everything the user needs to decide.

## 3. Shortest User Flow First
- Before laying out screens, map the happy path:
  - Fastest escape hatch (search / direct link / prefilled default).
  - Minimal clicks to the goal (no unnecessary intermediate modals/dropdowns).
  - No forced login when avoidable; no forced onboarding before first value.
- KashMap flows to protect:
  - Quick-add: type → confirm dialog → saved (≤ 3 taps, works offline).
  - Add expense from "+": 1 tap opens the right default segment.
  - Cashbook from anywhere: ≤ 2 taps (via Smart Add sheet, not buried in More).
  - Reports: from dashboard to a report in ≤ 2 taps.
  - Import: drop file → preview → confirm → result (no hidden success).
- Remove intermediate layers whenever a flatter path cuts clicks.

## 4. Minimum Viable Design
- Start from the **single core action** (heading + input + primary button). Do not invent headers, marketing sections, extra cards, or chrome unless asked.
- Ask: "What is the key functionality / main value of this screen?" Design only that first.
- Less colors, fewer words, less clutter. Remove unnecessary borders and nested boxes (don't box everything).

## 5. Gestalt Grouping & Spacing
- Group related items with **proximity** (tight internal gaps) and **similarity** (same shape, size, radius, color, weight) so the whole UI is scannable in 2–3s.
- Separate unrelated groups with clearly larger outer spacing.
- Our brain reads the whole before details: the screen must make sense as a whole at a glance; only then should fine details shine.
- **Generous spacing first:** start with more whitespace than feels necessary (e.g. `2–2.5rem` / 32–40px between major sections), then tighten related elements step by step. Evaluate by zooming out, not staring at one element.
- Never rely on cramped default gaps.

## 6. Design System & Tokens
- **Spacing scale (4px base, rem):** only `0.25` (4), `0.5` (8), `0.75` (12), `1` (16), `1.5` (24), `2` (32), `2.5` (40), `3` (48), `4` (64) rem. Values must be divisible by 4 (px) and come from tokens, not arbitrary numbers.
- **Colors:** 1 background + 1 foreground + 1–2 accent colors via semantic CSS variables (`--primary`, `--accent2`, `--success`, `--warning-subtle`, etc.). No hardcoded palette classes. Contrast: body ≥ 4.5:1, large ≥ 3:1.
- **Typography:**
  - One primary family + display family (existing: Inter / Newsreader / Geist Mono). Never center-align paragraphs or small body text.
  - **Inverse line-height:** smaller text → larger line-height (body 1.5–1.6, large headings 1.1–1.25). Line-height provides spacing above/below text; don't add redundant margins.
  - Money: mono + tabular-nums; Indian grouping.
- **Actions:** clear Primary (solid accent) vs Secondary (outline/ghost). Never make every action primary.
- **No lorem ipsum / vague data:** spacing that looks good with "Lorem" breaks with real amounts, long Indian names, long symbols. Test with realistic data.

## 7. Context-Driven Hierarchy, Edge Cases & Polish
- Identify the **#1 thing the user looks for first** on the screen; emphasize it with size, weight, contrast — and **de-emphasize competing elements** (lower contrast/opacity) so it stands out.
- Never enforce rigid tag sizes (`h1` = X, `h3` = Y). Size depends on context; sometimes a `p` should be larger than an `h2`.
- Zoom out after designing: if the key element doesn't stand out, adjust size, contrast, or spacing.
- Make the obvious option the most obvious — users scan for the first reasonable option. Your job is to make the right option the obvious one.
- **Split-Road Rule:** whenever a flow has ambiguous branches or high-stakes states, make the default/recommended path visually unmistakable and label alternatives explicitly rather than giving vague instructions.
  - Import confidence (verified / partial / heuristic): show the recommended action and label the alternative clearly.
  - Cashbook "Gave" vs "Got": never just "amount" — label direction explicitly.
  - Delete account / clear data: state irreversible consequences; require typed confirm; offer safe cancel as default.
  - Free vs Pro / trial start / Razorpay pay: label exactly what happens, when charged, and how to cancel; never hide the default.
  - Offline / sync: clearly show "saved locally — will sync" vs "synced" vs "retry needed"; never fake success.
  - Empty states: explain the state in plain language + one clear primary CTA.
- **Depth & flair (sparingly):** prefer soft elevation over heavy borders (glass only where `DESIGN.md` allows); accent color only for key actions; subtle gradients or clean cards only when flat lists feel bland.
- **Real-world formatting is part of polish:**
  - `100000.5899` is never acceptable → `1,00,000.59`.
  - `4.03000001%` → `4.03%` (clamp tiny deltas to `<0.01%`).
  - `₹0` in prose, `₹0.00` in aligned tables.
  - Gain/loss never color-only — include sign/icon/label.
  - Explain jargon on first use (XIRR, LTCG/STCG, NAV, SIP, STT, EPF, PPF) via tooltip/helper/help link.

## 8. Inclusive, Multi-Persona & Formatting Check (school kid → elderly)
Check every screen for:
- Body ≥16px, captions ≥12px; readable without pinch-zoom.
- Tap targets ≥44×44px mobile, ≥40px web dense tables.
- Critical actions never icon-only (delete, export, pay, edit).
- Plain language; acronyms explained on first use.
- Destructive/financial actions confirmed; reversible actions offer undo.
- Keyboard: full tab reachability, visible focus in both themes, modal focus trap.
- Screen reader labels on icon buttons, charts (summary), inputs.
- i18n expansion (~35% longer in Tamil/Malayalam): no truncation, clipped buttons, overlap.
- One-handed mobile: primary actions in thumb zone; nothing critical under system nav.
- Low-end/slow network: skeletons match final layout, no spinner-forever, no data loss on offline submit.
- Free-tier limits clear; upsell never blocks core tasks.
- Money/date/percent formatting correct everywhere (Indian grouping, ≤2 decimals, no NaN/undefined, no raw ISO dates).

## 9. Creativity Protocol (for new designs)
1. Know the basics (this skill + `DESIGN.md`).
2. Inspiration from the repo first: find similar screens in KashMap and reuse their patterns. If stuck, study common patterns in top finance apps — combine proven elements uniquely rather than reinventing from blank.
3. Note what you like/dislike as a real user (human, plain language, trust for money data).
4. Think, then step away: draft 2–3 variants, compare zoomed out, then choose.
5. Don't fall in love with the first design; iterate on feedback.
6. Finish something minimal and scannable first; polish after.

## 10. Self-Check Before Finishing (mandatory)
1. Can a user scan the primary heading and main action in under 3 seconds?
2. Would a first-time user (kid / teen / grandparent) know what to do next?
3. Is all placeholder data replaced with realistic, domain-specific copy (including long Indian names/amounts/symbols)?
4. Are spacing values from the 4px/rem scale tokens (no arbitrary px)?
5. Are secondary labels visibly de-emphasized vs primary content?
6. Is essential decision data visible (not hidden behind extra clicks)?
7. Does the shortest happy path require the fewest clicks? Is there an escape hatch?
8. Are ambiguous/high-stakes states clearly labeled with an unmistakable default?
9. Money/date/percent formatting correct everywhere (Indian grouping, ≤2 decimals, no NaN/undefined, no raw ISO dates)?
10. Both light and dark themes pass contrast and look intentional?
11. Did you design all five states (loading, empty, error, overflow, loaded)? Does the loading skeleton match final layout? Is `null` (loading) distinct from `[]` (empty)? Does the submit button lock and keep input on failure?
12. No `transition-all`, no raw palette classes, no uppercase tracking headings?
13. Tap targets, keyboard focus, screen-reader labels, and i18n expansion okay?
14. Did you reuse existing KashMap components instead of inventing new ones?

## 11. Audit & Usability-Test Mode
For each screen/component, report issues as:
`ID | Severity (P0–P3) | Screen | Viewport | Theme | Persona | Repro | Evidence (screenshot / px / contrast / file:line) | Rule violated | Fix`
Ban vague feedback. Every issue needs evidence and a cited rule. Do not edit code during audit unless explicitly asked.

**Task-based verification (usability test):**
- Frame UX changes around **task completion** (can the user finish the job in the shortest path?), not personal taste.
- Prefer side-by-side task tests over opinions: "add ₹40 puffs expense", "find this month's spend by category", "import a Zerodha tradebook", "record cashbook loan 'gave Ravi ₹500'", "export Net Worth PDF".
- Record: clicks, time, confusion points, dead ends, errors. If a first-time user pauses to think or asks "is this clickable?", treat it as a P1.
