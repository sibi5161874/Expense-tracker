# apps/mobile

Expo Router app for KashMap. See the repo root [CLAUDE.md](../../CLAUDE.md) for monorepo-wide
commands and architecture; this file covers what's specific to the mobile app.

## APK size budget

**Target: 35–40 MB** release APK/AAB (down from an unoptimized ~120 MB universal build).
CI enforces a **40 MB** hard ceiling — [`android-build.yml`](../../.github/workflows/android-build.yml)
and [`android-develop.yml`](../../.github/workflows/android-develop.yml) fail the build if the
assembled release APK exceeds it.

What keeps it in budget, enforced by `app.json` / `eas.json`:

- `expo-build-properties` → `enableProguardInReleaseBuilds` + `enableShrinkResourcesInReleaseBuilds`
  (R8/ProGuard code and resource shrinking).
- ABI splits in `eas.json`'s `preview` profile (`arm64-v8a` only) instead of a universal APK;
  `production` builds an AAB (`buildType: "app-bundle"`), which lets Play Store serve
  per-device splits.
- All raster assets under `assets/` are WebP (`scripts/optimize-assets.mjs`, via `sharp`), not
  PNG/JPG.
- No `xlsx` (replaced by `papaparse` for CSV export), no `react-native-webview` (payments route
  to the web app instead), no `expo-blur` (opacity-based `<View>` instead).

### Diagnosing a budget overrun

1. **Get a real number first.** Local `gradlew assembleRelease` output and an EAS cloud build
   can differ (signing config, split config) — don't guess from one source.
   ```powershell
   eas build --profile preview --platform android --non-interactive
   ```
2. **Find what grew.** `apps/mobile/android/app/build/outputs/apk/release/output-metadata.json`
   (after a local `expo prebuild` + Gradle build) lists per-ABI sizes; `unzip -l` the APK and sort
   by size to spot an unexpectedly large asset or `.so` file.
3. **Check for a new native dependency.** A new RN library often pulls in its own native code
   per ABI — `react-native-android-widget` and anything with a `.aar`/`.so` are the usual
   suspects. Confirm ABI splits are still active (`eas.json`) after adding one.
4. **Check `assets/`.** A PNG/JPG committed without going through `optimize-assets.mjs` is the
   most common regression — raster assets should only ever land as WebP.
5. **Re-run the budget check locally** before pushing, so you're not waiting on CI to find out:
   ```powershell
   cd apps/mobile/android
   ./gradlew assembleRelease
   ```
   then compare `app/build/outputs/apk/release/app-release.apk`'s size against 40 MB.

See `MOBILE_APK_PLAN.md` at the repo root for the full phased history of how the app got to this
budget, and the root `MOBILE_ROADMAP.md` for current feature-parity status against `apps/web`.
