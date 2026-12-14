# Session state — "where I left off"

Update this at the end of every work session. Keep it short — this is a
pointer, not a diary. Old entries can be trimmed once they're no longer useful.

## Current state (Updated 2026-12-14)

- **Branch:** `ui/ocean-slate-minimal`.
- **Shipped Tasks:**
  1. **Nested Navigation Stack & Back Behavior (`apps/mobile`):**
     - Moved the 4 tab screens (`dashboard`, `transactions`, `portfolio`, `more`) into `apps/mobile/app/(app)/(tabs)/` with `backBehavior="history"` on `<Tabs>`.
     - Converted `apps/mobile/app/(app)/_layout.tsx` to a `<Stack>` so drill-down flows (`Dashboard → More → Settings → Reports → Overall Report`) push onto native history and hardware/header back always unwinds one screen at a time.
  2. **Universal Quick-Add on Center "+" FAB & Mobile Web Orbling Placement:**
     - Added a center `"+"` button in `BottomNav.tsx` opening `UniversalQuickAddSheet.tsx` (4 cards: Expense/Income, Investment, Cashbook, Quick Type) and persisting `lastType` in `AsyncStorage` for long-press direct launch; removed duplicate bottom-right `+` FAB from `dashboard.tsx`.
     - Moved `apps/web`'s Orbling AI launcher orb on mobile viewports (`< md`) into `MobileHeader.tsx` next to the user avatar via `AiChatContext.tsx` so it never overlaps `MobileNav`'s center `+` FAB or `OrblingChatPanel`.
  3. **Safe Area, Keyboard Avoidance & Modal/Sheet Sizing (`apps/mobile`):**
     - Registered `quick-add` in `apps/mobile/app/_layout.tsx` as `transparentModal` (`backgroundColor: "transparent"`) and updated `quick-add.tsx` with `useSafeAreaInsets`, `KeyboardAvoidingView`, bounded scrollable body, and safe bottom padding so `"Review and save"` clears the Android nav bar without a black gap.
     - Updated `BottomSheet.tsx`, `Dialog.tsx`, `PickerField.tsx`, `PaginationControl.tsx` (+ `PaginationControl.test.tsx`), `BankStatementImportSheet.tsx`, `BrokerImportSheet.tsx`, all `BottomSheet`-hosted form sheets, `assets.tsx`, `transactions.tsx`, and `transactions-date.tsx` to use `useSafeAreaInsets`, `useWindowDimensions`, `keyboardShouldPersistTaps="handled"`, and dynamic `maxHeight`.
  4. **Pull-to-Refresh & Scroll Bounce Polish:**
     - Added `usePullToRefresh.ts` with an in-flight guard and fixed `refreshing={false}` bugs in `ReportKit.tsx`, `config.tsx`, `insurance.tsx`, and `investments.tsx` (plus `dashboard.tsx`, `portfolio.tsx`, `assets.tsx`, `cashbook.tsx`, `goals.tsx`, `transactions.tsx`).
     - Disabled accidental pull-bounce (`bounces={false}`, `overScrollMode="never"`) on static/form screens (`more.tsx`, `settings.tsx`, `billing.tsx`, `donate.tsx`, `feedback.tsx`, `calculators.tsx`, `reports.tsx`, modal sheets).
  5. **Floating Toast & Non-Shifting Offline Banner:**
     - Refactored `OfflineBanner.tsx` (moved after `<Stack>` in `apps/mobile/app/_layout.tsx`) to an absolutely positioned floating overlay (`top: insets.top + 8`, `pointerEvents="box-none"`, opacity/translateY animation respecting reduced motion, dismissible offline notice).
     - Added `ToastContext.tsx` (`showToast`) for floating auto-dismissing save confirmations across transactions, investments, cashbook, goals, assets, and insurance; updated `OfflineBanner.test.tsx`.
- **Verification note:**
  - `node` / `pnpm` are not installed in this Termux mobile environment, so `pnpm --filter mobile typecheck`, `pnpm --filter web typecheck/lint`, and Jest unit tests could not be executed locally here and should be run in CI / desktop environment.

## Next action

- Run `pnpm --filter mobile typecheck`, `pnpm --filter mobile test`, and `pnpm --filter web typecheck && pnpm --filter web lint` in CI or a Node environment, then smoke-test on Android device.
