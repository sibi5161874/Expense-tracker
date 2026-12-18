---
name: ui-cards
description: Design and implement cards, grids, pricing/comparison blocks, media overlays, and card-vs-row layouts without clutter, broken radii, or misaligned columns. Use when building dashboard cards, asset/holding cards, report hub cards, pricing tiers, mobile action-sheet grids, or any card component in KashMap (web and mobile).
---

# UI Cards & Layout Skill — KashMap Edition

Apply alongside `.agents/skills/ui-design/SKILL.md`, `.agents/skills/ui-states/SKILL.md`, and `DESIGN.md` tokens.
On conflict: `DESIGN.md` tokens → `ui-design` → `ui-states` → `ui-cards`.

## 0. Card vs row — choose the right shape first
- **Card (grid):** visual browsing / picking by icon, logo, or thumbnail.
  KashMap examples: holdings grid, asset-type picker, quick-add 4-card sheet, report hub tiles, pricing tiers, goal cards with icon.
- **Row / table / column:** scanning titles or comparing numbers.
  KashMap examples: transactions list, holdings table (web), cashbook list, capital-gains table, XIRR table, report row lists, settings rows.
- **Rule:** if the user's main job is *compare numbers*, it's a row/table — do not turn it into cards. If the job is *pick one of several options with visuals*, it's cards.
- Never wrap a plain number-comparison list in cards "to look modern" — that hurts scan speed.

## 1. Card Boundaries & Purpose
- **Layout first:** fix internal grouping (proximity + hierarchy, per `ui-design`) before drawing a border or background box.
- **Standalone meaning:** a card must make sense in isolation. If it only works inside a dropdown/menu/popover (context dependent), it is NOT a card — it is a list item or menu row.
- **Elevation by interactivity:** strongest card treatment (border contrast, surface elevation, glass) goes to the most interactive or recommended element. Static summary cards stay flat (per `DESIGN.md`: flat cards by default; glass only for floating/sticky/dialog surfaces with `--glass-edge`).
- **Primary vs secondary card:** on a page with one hero + several supporting cards, only the hero gets emphasis (bigger number, stronger hierarchy) — supporting cards stay quieter so the hero wins the 3-second scan.
  KashMap: `NetWorthHero` is the hero; KPI strip and `QuickStats` are supporting.
- **No decorative boxes:** remove borders when grouping alone is enough (e.g., a KPI strip inside a card should not have its own nested card border).

## 2. Geometry & Radii (`DESIGN.md` locked to 1rem)
- **Radius is fixed** (`--radius-2xl: 1rem` per `DESIGN.md`). Do not invent other radii per card; use the token.
- **Padding ≥ radius:** internal padding must be at least as large as the border radius so content never crowds or clips the corners (e.g., `p-4`/`p-6` for a `1rem` radius — never `p-1` inside a `rounded-2xl` card).
- **Nested radii:** if a panel/card nests inside another, clamp the inner radius — do NOT use `outer − padding` if it produces negative or square corners.
  Clamp: `inner = max(8, min(radius, outer − padding))` or use a small token (`0.5rem`/`0.75rem`). Never let a nested card look sharper than its parent.
- **Grid rhythm:** gutter between cards ≥ internal card padding, typically ~2× (e.g., `gap-6` between cards, `p-6` inside — or `gap-8` / `p-4`). If gutters are tighter than internal padding, cards visually merge into one blob.
- **Equal heights:** in a grid row of cards, keep heights equal (same column heights). Use CSS grid `auto-rows-fr` or align items with `stretch`; do not let one card be 40px taller because its title wrapped to 2 lines — clamp titles to 1–2 lines instead.
- **Consistent card size across sections:** hero cards can be bigger; but supporting cards in the same role (e.g., all KPI tiles) should share height, padding, and icon placement.

## 3. Field Pruning & Truthful Fallbacks
- For every field on a browse card, ask: *would the user still click / act without it?* Cut non-essential noise.
  KashMap holdings card: logo + symbol + qty + current value + P&L is enough. Do NOT add avg cost, beta, 52-wk range, sector, exchange, ISIN on the browse card — those belong on the detail (`stock-detail`) screen.
- **Media fallbacks:** when logo/icon/image is missing or loading:
  - Show a clean monogram/symbol badge (KashMap already has a fallback pattern in `StockLogo` — reuse).
  - Never show the literal string `undefined`, a broken image icon, or an empty square.
  - For asset cards without an image: use the category icon from asset config; never a blank card.
- **Truthful labels:**
  - Missing price → `"Price unavailable"` or `"Not set"` (never ₹0, never NaN).
  - Missing maturity date → `"No maturity"` (never "Invalid Date").
  - Missing category → default category icon + label (never "undefined").
  - A count with no value → `"—"` not `"0"` when it means unknown.
- **Never render:**
  - `NaN`, `Infinity`, `undefined`, `null`, `"Invalid Date"`, `"{}"`.
  - Raw slugs/snake_case names on a card.
  - An empty card with only a title.
- **Compact in cards:** per `DESIGN.md` formatting rules, money in cards uses compact form (`₹1.23 L`, `₹4.56 Cr`) with full value on tap/hover. Detail and export views keep full precision.

## 4. Actions, Trust & Alignment
- **One primary action per card.** Never two equal-weight buttons. Secondary actions are text/ghost, right-aligned or icon-only (with accessible label).
- **Anxiety-reducing microcopy** on the highest-stakes CTAs (pricing, payment, destructive actions). Answer the immediate objection next to the CTA:
  KashMap pricing (web `/pricing`, Settings→Billing, mobile web-checkout):
  - Lifetime Pro: `"₹850 — one-time, no subscription, no recurring charge"` (matches `PRICING.lifetime`).
  - Trial: `"30-day trial — ₹1 refundable verification, auto-refunded"` (matches `PRICING.trial`).
  - Free: `"Free forever — unlimited transactions, 25 assets, all reports"`.
  - Payment CTA: `"Secure checkout via Razorpay · No hidden fees"`.
  - Cancel/subscription: if subscription exists (`enabled: false`) and shown, label `"Cancel anytime · No lock-in"`.
  - Never imply a recurring charge on a lifetime product, and never imply lifetime on a subscription.
- **Accessible media overlays** (logo on a thumbnail, badge on a card, orb over content, icon over background):
  - Give icons over photos/backgrounds high-contrast backing: pill / circle scrim / subtle border so they stay legible on both light and dark imagery.
  - Test overlays on both light and dark thumbnails (AMOLED `#000` + light paper `#F8F9FA`).
  - Do not rely on a single tint.
- **Interactive semantics (a11y):**
  - Never nest `<button>` inside `<a>` — invalid HTML, breaks screen readers.
  - If a whole card navigates (e.g., report tile, holdings card), keep secondary controls (favorite, delete, menu) as *sibling* positioned controls (absolute inside a `relative` wrapper) — do not nest.
  - On mobile RN: touchable parent + sibling touchables — don't nest `Pressable` inside `Pressable`.
  - Tap target ≥44×44px mobile (`ui-design` §8) even for small icon buttons on a card.
  - Focus ring visible in both themes on interactive cards.
- **Cross-card alignment (pricing / comparison / KPI):**
  - Use **CSS subgrid** (or grid with `grid-template-rows` + row alignment) so titles, prices, feature lists, and CTAs align horizontally across columns even when copy lengths differ.
  - Do NOT rely on `margin-top: auto` alone — it only pushes the footer CTA down; it does not align the rows *above* it (features, bullets).
  - KashMap pricing tiers must align: tier name / price / billing interval / feature list (same row count or aligned) / CTA / fine-print trust copy.
  - KPI strip: same height, same label position, same value alignment — differences only in value digits.
  - Report hub cards: same icon size, same title lines (clamp 1), same CTA height.

## 5. Card states & skeletons (ties into `ui-states`)
- Every card must design all five states explicitly (per `ui-states`):
  - **Loading:** skeleton card matches real card height + column layout → no CLS. Same icon block, title bar, numeric bar, CTA placeholder.
  - **Empty:** if the card has no data (e.g., Goal card with no contributions, holdings card with no price), show an honest sub-message (not a blank card, not ₹0).
  - **Error:** if the card's own fetch fails, show error state inside the card with `[Retry]` — do not blank the page. Sibling cards stay loaded.
  - **Overflow:** long names, long symbols, long amounts — clamp with ellipsis and `min-w-0` on flex/grid children (see `ui-states` §5).
  - **Loaded:** the primary state; verify against the checklist below.
- **Anti-blink** (per `ui-states`): do not flash skeleton cards for fast fetches (<500ms). Keep previous card content faded on refresh — do not blank cards back to skeletons.
- **Never** initialize a card grid with `[]` meaning "loading" — use `null` loading, `[]` empty, error state, data state (see `ui-states` §0).

## 6. KashMap card type rules (apply where relevant)

### Net Worth Hero card
- Hero emphasis: big number (`font-display` per `DESIGN.md`), mono digits (`font-mono tabular-nums`), Indian grouping, subtle delta (color + sign + icon, not color-only).
- Sparkline/trend inside card is decorative — must not push hierarchy below the number.
- One primary CTA below the number (`View Overall Report` / `Refresh`); no competing buttons.
- Glass only if this card legitimately floats (it usually does not — keep flat per `DESIGN.md`).

### KPI Strip cards (Income, Expense, Net Savings, Portfolio P&L)
- Same height, same label position, same value baseline.
- Label de-emphasized (muted), value emphasized (mono, tabular-nums).
- Icon optional; if present, same size/position on every tile.
- Compact money in tile; full value on tap/hover.
- No sub-detail blocks inside KPI tiles; keep them one-glance.

### Holdings card (mobile portfolio list) / Holdings row (web table)
- Mobile card: logo + symbol + qty + current value + P&L; clamp symbol to 1–2 lines with `min-w-0`; amount right-aligned, `tabular-nums`.
- Web table row: numeric columns right-aligned, `tabular-nums`; do not use cards for the same data (comparison → rows/table).
- Missing live price → `"Price unavailable"` + subtle info; total excludes missing prices and shows a small hint ("2 holdings missing price").
- Do NOT put fundamentals (P/E, beta, 52wk) on browse card — those belong to the detail screen (`stock-detail`).

### Asset cards (13 classes)
- Icon/badge per asset type (category icon fallback if missing) — consistent size across all 13 classes.
- Show: name/label, primary value (current or maturity value), maturity date or "No maturity", one small status indicator (e.g., "Matures in 12d").
- One primary action (edit / view detail); delete is secondary and confirmed.
- Missing date or value → truthful fallback (`"No maturity"`, `"Not set"`), never NaN/Invalid Date.

### Goal cards
- Show goal icon (from `GoalIconPicker` — reuse, do not build a new picker on the card), goal name (clamp 2 lines), progress bar (transform/scaleX, not width animation), progress % (`tabular-nums`), target vs saved (compact).
- One primary CTA ("Add contribution"); edit/delete secondary.
- Progress value formatting: clamp tiny deltas to `<0.01%` (per `ui-states`).

### Cashbook counterparty cards
- Gave / Got direction must be explicit (Split-Road Rule) — icon + label + sign, not color-only. Net position ("You'll get ₹X" / "You owe ₹Y").
- Long counterparty name → clamp 2 lines with ellipsis (`min-w-0`).
- One primary action (Add entry / Settle); edit/delete secondary.

### Report hub cards
- Same icon size + title (clamp 1 line) + one-line description + arrow/CTA.
- Equal height across the grid; subgrid where descriptions vary.
- Do not add analytics preview numbers to the hub card (that's the report's job).
- Locked (Pro) reports show a lock badge (high-contrast pill) — same position on every locked card, never color-only.

### Quick-add 4-card action sheet (Expense/Income · Investment · Cashbook · Quick Type)
- Equal card sizes in a 2×2 grid; each has icon + label + one-line subtitle.
- Tap target ≥44×44px; the entire card is the tap target.
- Do not nest buttons inside cards; the whole card is the pressable.
- Long-press variant (last-used type) — subtle affordance; do not put an explicit "long press" label on every card.

### Pricing tiers (web `/pricing`, Settings→Billing, mobile checkout webview)
- Align columns: tier name / price / billing interval / features (same count or aligned rows) / CTA / trust microcopy — use subgrid or fixed row heights.
- Recommended tier (usually Lifetime Pro) — emphasis via border + subtle surface elevation; not a wall of gradient.
- Trust copy right next to CTA (see §4 above) — mandatory for money actions.
- Never hide the fact it's one-time vs subscription — say it explicitly (read from `packages/shared/src/config/tierConfig.ts`).
- Payment CTA button lock + spinner on submit (per `ui-states` §4) — no double-click creates.

### Modal / dialog cards (bottom sheets, dialogs)
- Card surface (per `DESIGN.md` — flat unless glass dialog) + radius 1rem + padding; footer Primary right, Secondary left; lock width during submit; safe-area bottom padding on mobile.
- No nested cards inside dialogs unless the dialog is genuinely a list of selectable options (in which case each option is a row, not a card).

### Marketing cards (landing, `/features`)
- Editorial card shape (per `DESIGN.md` marketing shape — not the app card shape).
- One CTA per card; trust copy near CTA; no stacked decorations.
- Feature cards use icon + short headline + 1-sentence body; equal height.
- No "AI-generic" tells: no purple gradients, no emoji-as-icon, no centered-everything, no all-caps tracking, no random shadows.

## 7. Self-check (mandatory before shipping any card/grid)
1. Is the card shape right for the job (card vs row)? Would a row/table be faster to scan?
2. Does the card make sense in isolation (not menu-dependent)?
3. Does only ONE element get the strongest emphasis per card, and does the hero card on the page actually win the 3-second scan?
4. Padding ≥ radius; nested radii clamped; grid gutter ≥ 2× card padding?
5. Equal heights across the row; titles clamp cleanly; CTAs align?
6. All five states designed (loading skeleton matches, empty has truthful copy, error is isolated with Retry, overflow clamps with `min-w-0`, loaded passes scan test)?
7. No `NaN` / `undefined` / `null` / `"Invalid Date"` / `₹0` on a card that actually means unknown?
8. Media fallbacks exist (logo/icon/monogram) — nothing renders blank or broken?
9. Money/date/percent/plural formatting correct in the card (Indian grouping, ≤2 decimals, compact with full value on tap)?
10. No `<button>` inside `<a>`; icon controls have accessible labels; tap targets ≥44px on mobile; focus ring visible in both themes?
11. Pricing/comparison: CTAs and feature rows aligned (subgrid or fixed rows); trust microcopy next to CTA; one-time vs subscription stated honestly?
12. No `transition-all`, no raw Tailwind palette classes, no uppercase tracking, glass only where allowed?

## 8. Audit mode
For each card/grid, report issues as:
`ID | Severity (P0–P3) | Card | Screen | Viewport | Theme | Persona | Evidence (screenshot / px / contrast / file:line / observed string) | Rule violated | Fix`

Checklist to run per card group:
- [ ] Card vs row choice correct.
- [ ] Isolated meaning.
- [ ] Elevation hierarchy matches interactivity; hero wins scan.
- [ ] Padding ≥ radius; nested radii clamped; gutter ≥ 2× padding.
- [ ] Equal heights; titles clamp; CTAs align (subgrid if varied copy).
- [ ] All five states present; skeleton matches height; empty truthful; error isolated; overflow clamps; no `NaN`/`undefined`.
- [ ] Media fallbacks; no blank/broken.
- [ ] Money/date/percent/plural formatting correct.
- [ ] No nested interactive elements; a11y labels; tap targets; focus rings.
- [ ] Pricing: trust copy + aligned rows + one-time/subscription honest.
- [ ] No AI-generic tells; `DESIGN.md` tokens only; motion rules respected.
