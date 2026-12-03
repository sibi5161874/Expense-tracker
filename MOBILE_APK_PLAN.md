# KashMap Mobile — APK Slimming, Offline-First & Quick-Add Plan

> Grounded in Phase 0 baseline inspection of `apps/mobile` (`expo ~57.0.24`, `react-native 0.86.3`, `react 19.2.3`).

## End Goals
1. **Release APK / AAB size:** **35–40 MB** (down from ~120 MB universal build).
2. **Offline-first daily use:** Transactions, investments, accounts, cashbook, goals, insurance, all 13 asset classes, reports, dashboard, CSV/PDF exports, CSV import, calculators, Financial Essentials, and net worth snapshots work without network.
3. **Web-companion routing:** Payments (`billing.tsx` / `react-native-webview`), AI chat (`AiChatSheet.tsx`), live price refresh, stock fundamentals, and Google OAuth are removed from mobile and routed to the web app via Settings & inline hints.
4. **Android home-screen quick-transaction widget:** Long-press app icon shortcuts + Android App Widget (`moneymanager://quick-add`) to log an expense/income offline in `< 5` seconds.

---

## Phase 0 — Baseline Findings

| Area | Current State | Action |
|---|---|---|
| **Build Config** | `apps/mobile/android/gradle.properties` has `hermesEnabled=true`, `android.enablePngCrunchInReleaseBuilds=true`, `reactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64`. `app.json` lacks `jsEngine: "hermes"` and `expo-build-properties` (`enableProguardInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`). | Configure `expo-build-properties`, ABI splits, and ProGuard/R8 shrinking in Phase 1. |
| **Assets** | `assets/` totals ~1.76 MB raw (`logo.svg` 604 KB, `icon.png` 393 KB, `logo.jpg` 319 KB, duplicated `chatbot.png` / `Chatbot_image.png` 74 KB each). | Convert PNG/JPG to WebP, drop unused `logo.svg` & `chatbot.png` duplicates in Phase 1/2. |
| **Heavy Deps** | `xlsx` (`^0.18.5`), `react-native-webview` (`13.16.1`), `expo-blur` (`~57.0.3`), `expo-auth-session` (`~57.0.12`), `expo-web-browser` (`~57.0.3`). | Replace `xlsx` with `papaparse` CSV, `expo-blur` with opacity `<View>`, and drop WebView/OAuth/AI/live-price modules in Phase 2. |
| **`expo-doctor` (16/21)** | Flags `app.json` root `splash` (SDK 57 uses `expo-splash-screen` plugin), missing `react-native-reanimated` peer, `react` version mismatch, and patch versions. | Resolve schema & peer warnings in Phase 1. |

---

## Phased Implementation Plan (1 Commit per Phase)

### Phase 1 — Build-Config & Asset Slimming (Target: ~45 MB)
- Add `expo.jsEngine: "hermes"` and `expo-build-properties` (`enableProguardInReleaseBuilds: true`, `enableShrinkResourcesInReleaseBuilds: true`) in `apps/mobile/app.json`.
- Migrate root `splash` config to `expo-splash-screen` plugin in `app.json`.
- Ensure `eas.json` `production` sets `android.buildType: "app-bundle"` and `preview` uses `apk` with `arm64-v8a` / ABI splits.
- Convert `apps/mobile/assets/` PNG/JPG files to WebP (`apps/mobile/scripts/optimize-assets.mjs` using `sharp`), remove unused `logo.svg` / duplicate assets, and audit loaded fonts (`@expo-google-fonts/inter`).

### Phase 2 — Dependency & Web-Only Feature Slimming (Target: 30–40 MB)
- **Payments:** Remove `apps/mobile/app/(app)/billing.tsx` (`react-native-webview`) and `apps/web/src/app/mobile-checkout/page.tsx` (plus `PUBLIC_PATHS` entry); replace with "Manage subscription on web" in Settings.
- **Google OAuth:** Remove `expo-auth-session` / `expo-web-browser` OAuth flow from `AuthContext.tsx`, `login.tsx`, `signup.tsx`; keep email/password login and add "Sign in with Google on web" link.
- **AI Chat:** Remove `apps/mobile/src/components/shared/AiChatSheet.tsx` and `ai-chat` calls; replace with "AI assistant available on web" entry in Settings.
- **Excel → CSV:** Remove `xlsx`, rewrite `apps/mobile/src/lib/exportToExcel.ts` to export `.csv` via `papaparse`, and update `ReportExportBar.tsx` labels to "Export CSV".
- **ProGate:** Remove `expo-blur` and replace `<BlurView>` in `apps/mobile/src/components/shared/ProGate.tsx` with an opacity `<View>` + lock icon.
- **Live Prices & Fundamentals:** Remove live-price auto-refresh and stock fundamentals card; display locally cached `holdings.live_price` with a "Live prices refresh on web →" banner.

### Phase 3 — Local SQLite Source of Truth
- Add `expo-sqlite` to `apps/mobile/package.json`.
- Mirror user-scoped tables locally (`accounts`, `categories`, `budget_limits`, `transactions`, `recurring_transactions`, `cashbook`, `contacts`, `goals`, `insurance_policies`, `net_worth_snapshots`, `investment_log`, `holdings`, all 13 `assets_*` tables, `user_profiles`) with `sync_state`, `local_updated_at`, `server_updated_at`, and `deleted_at`.
- Implement `apps/mobile/src/db/queries/*` and `sync_queue` table; route all reads/writes, dashboard, and reports through SQLite first.

### Phase 4 — Sync Engine & Offline Auth
- Integrate PowerSync (`@powersync/react-native`, `@powersync/expo-sqlite`) with user-scoped sync rules (`bucket.user_id = request.user_id`) OR `sync_queue` replay with last-write-wins (`server_updated_at`) and `sync_conflicts` logging.
- Persist auth session securely in `expo-secure-store` for offline CRUD up to 30 days, with silent token refresh on reconnect.
- Add thin top sync status banner (`Offline — changes will sync` / `Syncing N changes…` / `All synced`) per `DESIGN.md`.

### Phase 5 — Web-Companion Links in Settings
- Ensure `EXPO_PUBLIC_WEB_APP_URL` + `app.json` `extra.webAppUrl` fallback (`https://kashmap.app`).
- Add **"KashMap on the web"** section in `apps/mobile/app/(app)/settings.tsx` (`Linking.openURL(webAppUrl)`) with copy:
  *"More features available on web — AI assistant, live prices, Excel export, stock fundamentals, in-app purchase management."*
- Add inline `"… on web →"` links on Portfolio, Investments, Settings, and Reports.

### Phase 6 — Android Home-Screen Quick-Transaction Widget
- **Static App Shortcuts:** `"Add expense"` (`moneymanager://quick-add?type=expense`) and `"Add income"` (`moneymanager://quick-add?type=income`) + `apps/mobile/app/quick-add.tsx` (auto-focused single input, offline SQLite write + `sync_queue` enqueue, last-3 description chips).
- **Shared Parser:** `packages/shared/src/logic/quickAddParser.ts` + unit tests (`"40 puffs"`, `"₹40 puffs"`, `"income 5000 salary"`, etc.).
- **Android App Widget:** `react-native-android-widget` 1×1 `+` launcher and 2×2 quick-action widget opening `moneymanager://quick-add` (Android only in v1).

### Phase 7 — Offline Polish, CI Size Gate & Docs
- Finalize `DESIGN.md`-compliant offline/sync banners across screens.
- Add CI check in `.github/workflows/ci.yml` failing if release APK exceeds **42 MB**.
- Document size budget and bloat diagnostics in `apps/mobile/README.md` and update `MOBILE_ROADMAP.md`.

### Phase 8 — Update `CLAUDE.md`
- Update `Commands` and `Mobile parity` sections in `CLAUDE.md` to reflect offline-first SQLite architecture, web-companion routing, and APK size budget.
