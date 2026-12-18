# Feature: <Name>

## User & Goal
- **Persona:** <e.g., first-time user / returning investor / low-tech adult / elderly / power user / non-English (hi/ta/ml/te)>
- **Core Job (1 sentence):** <what they must finish>
- **Fastest Escape Hatch:** <search / direct link / prefilled default / quick-add>

## Happy Path (Target ≤ N clicks)
1. Land on `<entry>` → see `<primary action>`
2. `<Filter / select / input>`
3. `<Confirm / save>`
4. `<Success state + where they go next>`

## Must-Have Decision Signals
- Visible on list/card: <e.g., symbol, current value, P&L, "as of" timestamp>
- Visible on detail/action view: <e.g., qty, avg cost, fees, clear CTA hierarchy>
- Explicitly deferred (out of v1): <list>

## Ambiguous / High-Stakes States (Split-Road Rule)
- `<State, e.g., empty / error / split choice / destructive>`:
  - Recommended path (unmistakable): `<label + visual treatment>`
  - Alternatives (explicitly labeled): `<...>`
  - Consequence statement: `<exact copy>`
  - Undo / cancel available: `<yes/no>`

## Data & Formatting
- Money: Indian grouping, ≤2 decimals; compact in cards/charts (`1.23 L`, `4.56 Cr`) with full value on hover/tap; full precision in detail/export.
- Dates: `15 Dec 2026` or relative; never raw ISO in UI.
- Percent: ≤2 decimals; clamp tiny deltas to `<0.01%`.
- Long values to test: 60+ char category/account, long symbols, `₹1,23,45,678.90`, `-₹1,200`, `₹0`, `0.59`, `1.23 L`.

## States to Design
- Loading → skeleton matching final layout (`null`, never `[]`).
- Empty (new user, 0 rows) → plain language + one primary CTA.
- 0-results (search/filter) → echo query + clear filter CTA.
- Error (offline / backend) → actionable message + retry + request ID; keep form input.
- Offline → "saved locally — will sync" vs "synced" vs "retry needed".
- Overflow → clamp with ellipsis (`min-w-0` / `flexShrink: 1`).

## Acceptance Check
- [ ] Passes 3-second scan test (primary action + key data + next step)
- [ ] Would a first-time user (kid/teen/grandparent) know what to do?
- [ ] Uses project tokens & realistic Indian finance copy (no placeholders)
- [ ] Primary CTA clearly outweighs secondary actions
- [ ] Shortest happy path; escape hatch exists
- [ ] Split-road states labeled with unmistakable default + consequences
- [ ] All five states modeled (`null` vs `[]` vs `error` vs overflow vs loaded)
- [ ] Money/date/percent formatting correct everywhere
- [ ] Light + dark contrast pass; tap targets & keyboard focus ok
- [ ] i18n expansion doesn't clip/overlap
- [ ] Task test passes: `<specific task>` in ≤ N clicks
