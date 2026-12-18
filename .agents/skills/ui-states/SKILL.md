---
name: ui-states
description: Implement and audit all five UI states (loading, empty, error, overflow, loaded), optimistic updates, form resilience, accessible validation, partial failures, and defensive formatting. Use for every data-fetching or mutating screen, list, chart, form, modal, and dashboard widget in KashMap (web and mobile).
---

# UI States & Edge-Case Skill — KashMap Edition

Every data-driven screen MUST explicitly model **five states**:
**loading, empty, error, overflow, loaded**.
Design loading first. Never conflate `null` (loading) with `[]` (confirmed empty).

Apply alongside `.agents/skills/ui-design/SKILL.md` (layout/flow/conventions) and `DESIGN.md` (tokens). On conflict: `DESIGN.md` tokens → `ui-design` → `ui-states`.

**Companion skill:** for any card/grid/tile/pricing block, also apply `.agents/skills/ui-cards/SKILL.md` (card anatomy, radii, alignment, media fallbacks, card-vs-row choice).

## 0. State model — non-negotiable
- Track state explicitly, per data source:
  - `null` → still loading (show skeleton)
  - `[]` / `0` → server confirmed empty (show empty state)
  - `error` → failed (show error state with retry + request ID)
  - `data` → loaded (show content; can coexist with background refetch)
- NEVER initialize async collections as `[]` to mean "loading". That makes every returning user see "no transactions" for a split second before rows pop in.
- NEVER set state to `[]` on error — the "empty" lie stays on screen and hides the real problem.
- Distinguish per-section state (e.g., cashflow chart vs KPI strip vs holdings) so one failed request doesn't blank the whole dashboard.

## 1. Loading States
- **Scope:** swap ONLY the data container; keep page chrome (sidebar, header, page title, search, tabs, labels) visible. Never replace the whole screen.
- **Anti-blink timing (web + mobile):**
  - Delay spinner/skeleton appearance ~500ms for fast requests.
  - If shown, keep it up ≥200ms before swapping so it doesn't flash.
- **Skeletons match real content:**
  - Build from real rows/columns/cards so heights match → no CLS / layout shift.
  - Do NOT gray out the title, sidebar, tabs, filters — those are already known.
  - Chart skeletons: same container height + axis placeholders; not a generic bar.
- **Background refresh:** keep existing rows on screen (faded / subtle loading indicator) instead of replacing with skeletons. Users keep what they had.
- **Long operations** (e.g., first bank sync, import parse, monthly snapshot): show stage + progress copy ("Matching 3 of 5 accounts…", "Parsing 120 rows…") instead of a bare spinner. Never let it look frozen.
- **Offline-first mobile:** local SQLite read is near-instant → do NOT show a network skeleton when local data exists. Show "syncing…" subtle indicator separately from the data.

## 2. Empty States
Split into three distinct cases — never one generic "No data found":
- **First-time / true empty:**
  - Short headline (3–4 words), one sentence on what belongs here + how it gets here, one primary button that does exactly that.
  - KashMap examples:
    - Transactions: "No transactions yet" → "Add your first expense or import a bank statement" → `[Add transaction]` + secondary `[Import CSV]`.
    - Investments: "No holdings yet" → "Log a BUY to start tracking P&L" → `[Add investment]`.
    - Cashbook: "No cashbook entries" → "Track money you gave or got from people" → `[Add entry]`.
    - Goals: "No goals yet" → "Set a target to track progress" → `[Create goal]`.
- **No search/filter results:**
  - Echo the query ("No results for 'gym'") + a clear/reset filter button.
  - If filters applied, show which filters are active and one-tap clear.
- **Completed / zero-due:**
  - Acknowledge completion positively ("All budgets on track this month", "No pending dues") — no scary red/gray empty box.

## 3. Error States & Partial Failures
- **Copy:** plain language + owner ("We couldn't load your transactions — this is on us, not you.") Never just "Something went wrong."
- **Always provide:** `[Try again]` + a copyable error/request ID (reuse `requestId` from logger) so support doesn't need screenshots.
- **Isolate failures:**
  - Chart fails → keep KPI numbers.
  - Holdings fails → keep KPI strip / cashflow.
  - Report section fails → keep rest of report; offer retry on that block.
  - Never replace a whole page with one error panel when only one widget failed.
- **Partial sync / import:**
  - Report counts ("4 of 5 accounts synced", "118 of 120 rows imported").
  - Per-item reconnect/retry action.
  - Persistent indicator (sidebar/header badge) after the toast disappears.
  - Note: toasts auto-dismiss, but the problem persists — keep an in-page marker.
- **Offline / backend errors:** actionable message + retry; never crash; never lose form input.
- **404 / not-found / error boundary:** match brand, offer path back (Dashboard / Reports / Retry).

## 4. Mutations & Forms
- **Submit buttons:**
  - Lock width during request (no jump when spinner appears).
  - Inline spinner inside the button.
  - Ignore duplicate clicks while in-flight (no triple-creates).
  - Pair with server-side idempotency for money/record-creating actions (already in `applyPaymentCapture.ts`; apply same pattern to bulk imports).
- **Optimistic updates (allowed):**
  - Low-risk, reversible (marking a recurring bill paid, toggling a category).
  - Show result immediately; roll back on failure with undo/toast.
- **Optimistic updates (FORBIDDEN):**
  - Payments (Razorpay), account deletion, irreversible data clears, destructive bulk operations. Wait for the server, then reflect.
- **Failed saves:**
  - Keep everything the user typed; show error at top + inline at the field.
  - Retry is one click (no re-fill).
  - Never clear the form on failure.
- **Validation (accessible + non-hostile):**
  - Do NOT validate before the user types (no pre-input red).
  - Validate on blur or submit.
  - Clear the error the moment it's fixed.
  - Always pair color with **icon + text message** (never color-only — 1 in 12 men are colorblind).
  - Required fields: label clearly, block submit with clear reason.

## 5. Overflow, Defensive Formatting & Data Imperfections
Design and test with **imperfect real-world data** — break it on purpose.

- **Missing fields:**
  - Missing category/icon → fall back to a category default (never render the literal string `undefined`).
  - Missing price/cost/fees → show "Not set" (never `NaN`, never `null`).
  - Missing date → "Date not set" (never "Invalid Date").
  - Missing account → default to Cash, or mark "Unassigned" with a quick link.
- **Summing with missing prices:**
  - Filter/coalesce nullable numbers before summing — one missing price must not turn a subtotal or portfolio total into `NaN`.
  - Show a subtle "N items missing price" hint, not a silent wrong total.
- **Money formatting (must be consistent everywhere):**
  - Indian grouping `1,00,000.59`, max 2 decimals, no FP artifacts.
  - Compact in cards/charts (`1.23 L`, `4.56 Cr`, `1.2 K`) with full value on hover/tap; full precision in detail/export.
  - Zero: `₹0` in prose; `₹0.00` in aligned tables.
  - Negative: consistent `-₹1,200` + sign/icon (never color-only).
  - Threshold: exact below ₹1,000; compact above (per UI spec, don't invent new thresholds without `DESIGN.md` approval).
  - Never render `NaN`, `Infinity`, `undefined`, `null`, `"Invalid Date"`.
- **Percent formatting:**
  - ≤2 decimals; clamp tiny deltas to `<0.01%`; never `4.03000001%`.
- **Text overflow:**
  - Long unspaced strings (domains, symbols, long emails, UPI IDs, tokens): allow wrap or 2-line clamp, then truncate with ellipsis.
  - Flex/grid children that hold text MUST have `min-w-0` (web) / `flexShrink: 1` (RN) so ellipsis actually works.
  - Long Indian names/accounts/categories: clamp to 2 lines on cards; full value in detail view.
  - Very large numbers must not squeeze the name to nothing — cap the balance width or use compact format.
  - Test: `₹1,23,45,678.90`, `-₹1,200`, `1.23 L`, `0.59`, `₹0`, 60-char category name, long email, long symbol, long UPI ID.
- **Pluralization:**
  - `0 results`, `1 result`, `12 results` — never "1 results".
  - Same for "1 transaction / 2 transactions", "1 day / 2 days".
  - Handle in shared formatter; do not string-concat `+ "s"` in components.

## 6. Mobile (RN) specifics
- Safe area + keyboard avoidance: state panels must not be clipped by nav bar or keyboard.
- Skeletons match card heights; no layout shift when data arrives.
- Pull-to-refresh only on data screens; never on static/form screens.
- Offline state: "saved locally — will sync" vs "synced" vs "retry needed" — honest copy, never fake success.
- Toast/banner: floating overlay (no layout shift); persistent badge for ongoing partial failures.
- Long-press/duplicate tap protection on create buttons (same as web submit lock).

## 7. Audit mode (evidence-based)
For each screen, report each missing/broken state:
`ID | Screen | State (loading/empty/error/overflow/loaded) | Viewport | Theme | Persona | Evidence (screenshot / px / file:line / observed string like "NaN" or "undefined") | Rule violated | Suggested fix`

Checklist to run per screen:
- [ ] Loading keeps chrome; skeleton matches final height; anti-blink timing.
- [ ] Background refresh keeps old rows (no skeleton flash).
- [ ] `null` vs `[]` vs error are distinct states.
- [ ] Empty has 3 variants (first-time / no-results / completed) with correct copy + one primary action.
- [ ] Error explains what failed, includes Try again + request ID; failures isolated to the failing block.
- [ ] Partial sync reports counts + per-item retry + persistent indicator.
- [ ] Submit button locks width, blocks double-submit; failure keeps form input.
- [ ] Validation on blur/submit; errors clear when fixed; icon + text + color.
- [ ] Missing fields fall back cleanly (no NaN / undefined / Invalid Date).
- [ ] Totals ignore/flag missing prices.
- [ ] Money/percent/date/plural formatting correct with real long values.
- [ ] Flex/grid text containers shrink (`min-w-0`) so ellipsis works.
- [ ] Optimistic updates only for low-risk reversible actions.
- [ ] Mobile safe-area/keyboard/offline honesty verified.

## 8. KashMap State Examples (apply verbatim where relevant)

### Dashboard
- Loading: skeleton matching NetWorthHero + KPI strip + Cashflow chart height; page title/sidebar/AI header remain visible. Anti-blink 500ms.
- Background refresh (pull-to-refresh / focus): keep old cards faded; do NOT swap to skeleton.
- Empty (new user, 0 txns, 0 assets): onboarding checklist card + "Add your first transaction" primary; hide empty charts (don't render ₹0 charts with empty axes).
- Error (net worth fetch fails): isolate to NetWorthHero error card with Retry + request ID; KPI strip and Quick Add remain usable.
- Overflow: ₹1,23,45,678.90 net worth → compact ₹1.23 Cr with full value on tap; long account name clamped with ellipsis (`min-w-0` on wrapper).
- Partial: portfolio fetch fails but cashflow succeeds → portfolio widget shows its own retry, cashflow stays loaded.

### Transactions list
- Loading: skeleton rows with same height/columns as real rows; filters/tabs visible.
- Empty (first-time): "No transactions yet" + `[Add transaction]` + secondary `[Import CSV]`.
- Empty (search "gym"): "No results for 'gym'" + `[Clear search]`.
- Empty (filter category=Food, month=0): "No Food expenses in this month" + `[Clear filters]`.
- Error: "We couldn't load your transactions — this is on us." + `[Try again]` + copyable request ID. Filter bar remains visible.
- Overflow: 60-char category clamped 2 lines; long description ellipsis with `min-w-0`; negative amount `-₹1,200` with sign + semantic color.
- Loaded: rows + pagination footer with safe-area bottom padding.
- Mutation: delete transaction → confirm; optimistic only if reversible; on failure keep row + toast with undo/retry.

### Investments / Portfolio
- Loading: skeleton holdings rows; KPI strip skeleton matches height.
- Empty (no holdings): "No holdings yet" + `[Add investment]` + secondary `[Import broker CSV]`.
- Price-missing holding: current value shows "Price unavailable" (never ₹0/NaN); total excludes missing prices and shows "2 holdings missing price" hint.
- Error (live price fetch fails): keep invested/avg cost/P&L from stored prices; show "Prices as of `<timestamp>`" + Retry; do not blank holdings.
- Overflow: long symbol/company name 2-line clamp; huge value compact ₹4.56 Cr with full value on tap.
- Tax-loss harvesting / Capital gains: if compute fails, show partial results for what worked, with Retry on the failed block.

### Cashbook
- Empty: "No cashbook entries" → "Track money you gave or got from people" → `[Add entry]`.
- Gave/Got clarity (Split-Road Rule): never just "amount" — explicit "Gave" vs "Got" labels with icon; net summary "You'll get ₹X / You owe ₹Y".
- Error on counterparty summary: summary panel retries; list remains usable.
- Overflow: long counterparty name clamped; large amount compact with full on tap.

### Reports
- Loading: report shell (title, tabs, export bar) visible; body skeleton matches chart/table heights.
- Empty (no data for range): "No transactions in this period" + `[Change range]`; do not render empty charts.
- Error per block: if chart block fails, table still renders; block shows Retry.
- Export: PDF/CSV/Excel button disabled with spinner while generating; blocks double-click; keeps report visible if export fails, shows error toast + Retry.
- Overflow: long report rows wrap/clamp; numeric columns right-aligned, tabular-nums, Indian grouping; never raw ISO dates in preview.

### Quick-add (mobile + web)
- Parse loading (LLM online): dialog opens immediately with local parse; show subtle "Refining…" badge; never block on LLM; never overwrite user-edited fields (use `untouchedFields`).
- Empty input submit: inline validation (icon + text), not color-only; button stays disabled until parseable or user fills.
- Parse failure/offline: still open dialog with empty fields + focus missing field; explain "Couldn't read an amount — add it below".
- Save mutation: button locks width + spinner; blocks double-submit; on failure keeps dialog open with all fields and shows error at top.
- Overflow: long description in quick-add input scrolls; preview dialog wraps description 2 lines then clamps.

### AI Chat
- Loading/tool call: show "Thinking… / Checked your investments" steps; keep prior messages visible.
- Rate-limit warning: when `tokens_remaining < prompt estimate`, warn before send (non-blocking confirm); on 429 show countdown banner, disable send until reset — never auto-retry.
- Error (Groq fails / key invalid): inline error message in chat + Retry; keep user's last question so they can retry in one click; never lose draft.
- Render failure (OpenUI parse fails): fall back to Markdown for that message; log `openui_parse_failure`; never crash chat panel.
- Overflow: long user text wraps; tables/DSL fallback scroll inside message bubble; never overflow the panel.
- Empty: first-open greeting + 3 suggested questions (data-specific, realistic).

### Settings & Billing
- Save profile: lock button, keep input on failure, show error at top.
- Delete account (high-stakes): typed-email confirmation; irreversible copy explicit; default button is Cancel.
- Export data: spinner + "Preparing export…"; failure keeps page, shows error + Retry.
- Billing (web-only, mobile routes to web): trial copy honest (30 days, ₹1 refundable verification); lifetime ₹850 one-time; no hidden default.
