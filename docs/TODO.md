# Mobile TODO: gaps found in the competitor comparison

Fourteen gaps found on 17 Dec 2026 by comparing KashMap's Android app with seven open-source
expense trackers listed on Orion Store: Tally, FinFlow, SumBuddy, MoneyPal, NexusSave, Expend
and Masrofy. Each item says who already does it, how to build it here, and when it counts as
done.

Scope is `apps/mobile`, with pure logic in `packages/shared`. Touch `apps/web` only where an
item says so.

## Order of work

| Phase | Items | Why this order |
| --- | --- | --- |
| 1. Quick wins | 1 App lock · 2 Amount math · 3 Undo · 4 Text size · 5 Obtainium docs | Small, independent, visible on day one. |
| 2. Trust & retention | 6 Restore · 7 Reminders · 8 Accent themes · 9 APK size · 10 In-app updater | Medium work. Restore is also needed for phase 4. |
| 3. Faster entry | 11 Voice entry · 12 Receipt scan | Both reuse the quick-add pipeline and the user's Groq key. |
| 4. Local-first | 13 No sign-up · 14 No internet permission · 5b F-Droid | Depends on restore (6) and the planned guest-mode redesign. |

Status key: `[ ]` not started · `[~]` in progress · `[x]` done.

---

## Phase 1 — Quick wins

### 1. [ ] App lock (fingerprint / face / device PIN)

- **Who has it:** Tally, FinFlow, Masrofy.
- **Why:** this app holds a user's whole net worth. Without a lock, anyone holding the
  unlocked phone can read it.
- **Plan:**
  1. `expo-local-authentication` is already a dependency but nothing calls it. Add
     `src/lib/appLock.ts` that wraps `hasHardwareAsync`, `isEnrolledAsync` and
     `authenticateAsync`, with `disableDeviceFallback: false` so the device PIN still works
     when biometrics fail.
  2. Settings → Privacy: an "App lock" switch, stored in AsyncStorage. Show it only when
     `isEnrolledAsync()` is true. Otherwise say "Set up a screen lock in Android settings
     first."
  3. `LockGate` in `app/_layout.tsx`: covers the app on cold start, and when the app returns
     from the background after more than 60 s (an `AppState` listener, with the timeout
     configurable at 0 s / 1 min / 5 min).
  4. The lock covers the quick-add widget and the app shortcuts too, since they open screens
     in the app.
  5. Hide the app's content in the recent-apps screen while locked (`FLAG_SECURE` via a small
     config plugin, or a blank overlay on `AppState` "inactive").
- **Done when:** turning lock on, backgrounding the app for over a minute and reopening it
  asks for a fingerprint; cancelling leaves the app covered; device PIN works as a fallback.
  Unit tests cover the timeout logic.
- **Effort:** small.

### 2. [ ] Math in the amount field (`120+45`)

- **Who has it:** Tally, FinFlow, MoneyPal, Masrofy.
- **Plan:**
  1. `packages/shared/src/logic/amountExpression.ts`: `evaluateAmountExpression(text)`
     returns `{ ok: true, value } | { ok: false, reason }`. Supports `+ - × ÷ * /`, decimals
     and normal operator precedence, with a hand-written parser (never `eval`/`Function`).
     Round to 2 decimals. Reject a result of 0 or below and division by zero.
  2. Extend `src/lib/decimalInput.ts` so `sanitizeDecimalText` keeps operator characters
     when expressions are allowed.
  3. `AddTransactionSheet` and `NumberField`: while the text holds an operator, show a live
     preview under the field ("= ₹165.00"). On blur or Save, replace the text with the
     result.
  4. Add a small operator row above the number keyboard, since Android's numeric keypad has
     no `+`.
- **Done when:** typing `120+45×2` and saving stores 210. Shared tests cover precedence,
  `1.2.3`, a trailing operator, `÷0` and negative results.
- **Effort:** small.

### 3. [ ] Undo

- **Who has it:** Tally (every change), Masrofy (delete).
- **Today:** partly. Some deletes confirm with a dialog, and none can be undone.
- **Plan:**
  1. Replace the confirm dialog on single-row deletes (transactions, holdings, assets,
     cashbook entries, goals) with an immediate optimistic removal plus a toast:
     "Transaction deleted · Undo", shown for 5 s.
  2. Hold back the real delete mutation until the toast expires. Undo cancels it and puts
     the row back in the query cache. If the app goes to the background first, send the
     delete at that point.
  3. Bulk deletes and account deletes keep their confirm dialog, because they are too large
     to hold back.
  4. One `useUndoableDelete(mutation, describe)` hook, so each screen adds about one line.
- **Done when:** deleting then tapping Undo leaves the server row untouched (checked in the
  Supabase table); waiting 5 s deletes it. A hook test runs with fake timers.
- **Effort:** small to medium.

### 4. [ ] Text size control

- **Who has it:** Tally, FinFlow, NexusSave.
- **Plan:**
  1. Settings → Appearance: Small 0.9× · Default 1.0× · Large 1.15× · Extra large 1.3×,
     stored next to the theme preference.
  2. `AppText` (`src/components/common/AppText.tsx`) multiplies each variant's size by the
     chosen scale. The system font scale still applies on top, capped with
     `maxFontSizeMultiplier` on dense rows (amounts in tables, chart labels) so layouts
     don't break.
  3. Run the `break-ui` pass at Extra large on the dashboard, transactions and the add
     sheet.
- **Done when:** every screen stays readable with no clipped amounts at Extra large plus the
  largest system font.
- **Effort:** small.

### 5. [ ] Obtainium install docs (F-Droid comes later, as 5b)

- **Who has it:** Tally (F-Droid), SumBuddy (Obtainium, Orion).
- **Plan:**
  1. Publish stable releases as non-prerelease GitHub Releases tagged `vX.Y.Z`, each with
     one APK named `kashmap-vX.Y.Z.apk` and a `.sha256` file next to it. Develop builds stay
     prereleases, so Obtainium users can pick a channel.
  2. README → "Install on Android": GitHub Releases, Obtainium (Add App → paste the repo
     URL) and the signing certificate's SHA-256 fingerprint so users can verify it.
  3. Add `fastlane/metadata/android/en-US/` (title, short and full description, icon,
     phone screenshots). IzzyOnDroid, F-Droid and Orion all read this layout.
- **Done when:** Obtainium installs and updates the app from the repo URL alone.
- **Effort:** small.

---

## Phase 2 — Trust & retention

### 6. [ ] Restore from backup

- **Who has it:** Tally, FinFlow, Expend, Masrofy.
- **Today:** Settings → "Export JSON backup" (`exportJson` in `src/hooks/useAccountData.ts`)
  writes a file, but nothing can read it back.
- **Plan:**
  1. Add `formatVersion` and `exportedAt` to the export, and a Zod schema for the whole file
     in `packages/shared/src/schemas/backup.schema.ts`, built from the existing per-table
     schemas.
  2. `packages/shared/src/logic/backupRestore.ts`: validate the file, then build an ordered
     insert plan that respects foreign keys (accounts and categories → transactions →
     holdings/assets → goals/cashbook). Pure and unit-tested.
  3. Settings → "Restore from backup" via `expo-document-picker`. First show a summary
     ("412 transactions, 9 accounts, 23 holdings from 3 Dec 2026"), then offer two modes:
     **Merge** (upsert by id, the default) or **Replace** (delete everything first; a typed
     confirmation is required).
  4. Insert in batches of 500 and show progress. On failure, name the table and row that
     failed. Don't leave a half-restored state unreported.
  5. A backup from a newer `formatVersion` is refused with a message to update the app.
- **Done when:** export → wipe → restore gives identical row counts and net worth. Tests use
  a fixture backup, including one with a broken foreign key.
- **Effort:** medium. **Unblocks:** item 13.

### 7. [ ] Reminders / notifications

- **Who has it:** Tally, FinFlow, SumBuddy, Expend, Masrofy.
- **Plan:**
  1. Add `expo-notifications`, local notifications only (no push server, no FCM).
  2. Four reminder types, each with its own switch and time in Settings → Reminders:
     - **Daily log nudge** at a chosen time, skipped if a transaction was already added
       that day.
     - **Maturities:** FD/RD/NSC/SGB maturity 7 days and 1 day before, using the dates the
       asset logic already computes.
     - **Cashbook due dates:** money lent or borrowed that is due.
     - **Recurring transactions:** the day one is due.
  3. `src/lib/reminderScheduler.ts` cancels and reschedules every reminder after any
     mutation that changes dates, and on app start. Android allows about 500 pending alarms,
     so schedule only the next 60 days.
  4. Ask for the notification permission (Android 13+) only when the user turns the first
     reminder on, never on first launch.
  5. Notification text never shows amounts while the app lock (item 1) is on.
- **Done when:** a test FD maturing in 2 days produces a notification at the set time, and
  deleting the FD cancels it. Scheduler tests cover the 60-day window.
- **Effort:** medium.

### 8. [ ] Accent colour / themes: expand from 3 accents to 6

- **Who has it:** FinFlow (8 palettes + custom), Expend (6), Masrofy (6), Tally (Material
  You).
- **Today:** partly done. `apps/mobile/src/theme/tokens.ts` defines three accents (Emerald,
  the default, plus Plum and Mint), and Settings already has a picker for them.
- **Plan:**
  1. Add three more presets alongside the existing three, each with tuned light and dark
     hexes in `tokens.ts`, using the same `AccentDefinition` shape. Keep Emerald as the
     default.
  2. `ThemeProvider` derives `primary`, `primaryContainer`, `onPrimary` and the chart seed
     from one accent hex. Reuse `generatePalette` from
     `packages/shared/src/logic/colorPalette.ts` (already seeded from `theme.primary`), so
     charts follow the accent automatically.
  3. Every preset must pass 4.5:1 for text on primary and 3:1 for UI against the card in
     both modes. Add a test that checks each preset.
  4. Material You wallpaper colours need a native module. Skip them in v1 and note this in
     Settings.
- **Done when:** switching accent updates buttons, tabs, the hero and charts with no restart,
  and the contrast test passes for every preset.
- **Effort:** medium.

### 9. [ ] APK size: 38.3 MB → under 25 MB

- **Who's smaller:** Tally 0.8 MB, Expend 1.4 MB, SumBuddy 4.7 MB, Masrofy 7.6 MB, FinFlow
  18.3 MB.
- **Already done:** arm64-only build (`-PreactNativeArchitectures=arm64-v8a` in
  `android-develop.yml`) and R8 (`enableProguardInReleaseBuilds`).
- **Plan:**
  1. **Measure first:** run `apkanalyzer` / `unzip -lv` on the develop APK and record the
     top 20 entries by size here, before changing anything.
  2. Set `enableShrinkResourcesInReleaseBuilds: true` in the `expo-build-properties` config.
  3. Native libraries: set `useLegacyPackaging` for `jniLibs` so `.so` files are stored
     compressed. This shrinks the download, at a small cost to install size.
  4. Fonts: three families are bundled (Inter, Crimson Pro, Source Code Pro). Keep only the
     weights that are actually used, and consider dropping a family.
  5. Check that `lucide-react-native` icons are imported one by one, and look for large
     JavaScript dependencies with `npx expo export --dump-sourcemap` plus
     `source-map-explorer`.
  6. Add a CI step that fails the build if the APK exceeds the budget, and lower the budget
     in `android-develop.yml` from 35–40 MB to 25 MB.
- **Done when:** a develop APK under 25 MB that passes the same smoke test.
- **Effort:** medium to large (unknown until step 1).

### 10. [ ] In-app updater (GitHub build only)

- **Who has it:** SumBuddy, Expend, Masrofy.
- **Constraint:** Google Play forbids apps that update themselves, so this ships only in the
  GitHub/Obtainium build. Gate it with an `EXPO_PUBLIC_DISTRIBUTION=github` build variable,
  and don't request `REQUEST_INSTALL_PACKAGES` in any other build.
- **Plan:**
  1. Once a day (and from Settings → About → "Check for updates") call the GitHub Releases
     API for the latest non-prerelease, then compare its version code with the installed
     one.
  2. Show "Version 1.3.0 is available" with the release notes, and download only on tap.
  3. Download with `expo-file-system`, check the SHA-256 against the release's `.sha256`
     using `expo-crypto`, then open Android's installer through `expo-intent-launcher`.
     Android asks the user to confirm.
  4. Turn the check off when Obtainium or Orion installed the app (check the installer
     package name), as SumBuddy does.
- **Done when:** installing an older APK, then Check for updates → Install, ends on the
  newer version with data intact. A tampered file fails the checksum and is not opened.
- **Effort:** medium. **Depends on:** item 5's release naming.

---

## Phase 3 — Faster entry

### 11. [ ] Voice entry

- **Who has it:** FinFlow.
- **Plan:**
  1. A mic button in the quick-add sheet (`UniversalQuickAddSheet.tsx`). Record with
     `expo-audio`, at most 15 s.
  2. **With a Groq key** (already stored by `src/lib/quickAddKey.ts`): send the audio to
     Groq's Whisper transcription endpoint, then feed the text into the existing
     `runQuickAddPipeline`. Everything after the transcript is already built.
  3. **Without a key or offline:** use Android's on-device speech recogniser through
     `expo-speech-recognition`, if it fits the size budget from item 9; otherwise hide the
     mic and say a Groq key is needed.
  4. The transcript appears in the text box for editing before anything is parsed. As
     today, nothing is saved until the user submits the form.
  5. Ask for the microphone permission on first tap, never at launch.
- **Done when:** saying "spent four fifty on lunch" pre-fills an expense of ₹450 in Food.
  Parser tests cover spoken-number forms ("four fifty", "two thousand").
- **Effort:** medium.

### 12. [ ] Receipt photo / scan

- **Who has it:** FinFlow (AI scan), NexusSave, Masrofy (photo attachment).
- **Plan (v1, scan only, nothing stored):**
  1. A "Scan receipt" button in the add sheet, using `expo-image-picker` with the camera or
     gallery. Downscale to about 1280 px wide before sending.
  2. With a Groq key, send the image to a Groq vision model with a strict JSON schema
     (merchant, date, total, currency, suggested category). Validate the reply with Zod and
     pre-fill the form through the same path the quick-add LLM merge uses.
  3. Without a key, explain that scanning needs a Groq key and link to the quick-add key
     setting.
- **v2 (later): keep the photo.** A Supabase Storage bucket `receipts` with per-user RLS (a
  migration plus a policy following RULES.md), a `receipt_path` column on transactions, and a
  thumbnail on the transaction row. This adds storage cost and must count towards export and
  account deletion.
- **Done when:** a photographed restaurant bill pre-fills amount, date and merchant, and the
  user can correct them before saving.
- **Effort:** medium (v1), large (v2).

---

## Phase 4 — Local-first

These three change what KashMap fundamentally is (a cloud-synced app), so they follow the
guest-mode redesign already planned: guests keep all data on the phone, can export/import,
and upload it when they create an account.

### 13. [ ] No sign-up needed

- **Who has it:** Tally, FinFlow, NexusSave, Expend, SumBuddy (until splitting).
- **Today:** guest sign-in exists, but it is a Supabase anonymous user, so it still needs the
  network and the server.
- **Plan:**
  1. "Use without an account" on the login screen starts a **local profile**: data lives
     on the device (`expo-sqlite`) behind the same query interfaces the screens already use,
     so screens don't change.
  2. Shared query functions get a storage adapter (Supabase or local). Start with
     transactions, accounts and categories, then assets and holdings.
  3. Features that need a server (live prices, Nifty compare, email reports, web sync) show
     "Needs a free account" with a sign-up button instead of failing.
  4. "Create account" uploads the local data using item 6's restore insert plan, then
     switches the adapter.
- **Done when:** a fresh install in airplane mode can add accounts and transactions, survive
  a restart, and later upload everything on sign-up with matching counts.
- **Effort:** large. **Depends on:** item 6.

### 14. [ ] No internet permission (offline build)

- **Who has it:** Tally (no network permission at all), NexusSave.
- **Constraint:** the main app needs the internet for sync, prices and sign-in, so it can't
  drop the permission. This only makes sense as a separate **"KashMap Offline"** build:
  local profile only (item 13), with no sync, prices or AI.
- **Plan:**
  1. A build variant with its own `applicationId` (`…offline`) and a config plugin that
     removes `android.permission.INTERNET` from the merged manifest.
  2. Hide every online-only feature in that variant at build time.
  3. Publish it as a second APK on the same release.
- **Done when:** `aapt dump permissions` on the offline APK shows no INTERNET, and the full
  local flow works.
- **Effort:** medium once item 13 exists. **Lowest priority:** do it only if users ask.

### 5b. [ ] F-Droid listing

- **Plan:** F-Droid builds from source, requires reproducible builds, and forbids
  proprietary libraries. Before applying, check the dependency tree for Google Play
  services, Firebase and Expo's update service, and confirm that `expo prebuild` plus Gradle
  builds without network-fetched binaries. Submit to **IzzyOnDroid** first (it accepts
  prebuilt APKs and reads the metadata from item 5), then the main F-Droid repository.
- **Effort:** medium; much of it is waiting for review.

---

## Not on this list (decided elsewhere)

SMS auto-import and bill splitting also came up as gaps (SumBuddy, Expend). They are larger
product decisions, and Google Play restricts SMS permissions, so they are tracked separately
if wanted.
