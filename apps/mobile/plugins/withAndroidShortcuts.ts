import fs from "fs";
import path from "path";
import {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  type ConfigPlugin,
} from "expo/config-plugins";

const SHORTCUTS_XML = `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <shortcut
      android:shortcutId="add_expense"
      android:enabled="true"
      android:icon="@drawable/ic_shortcut_expense"
      android:shortcutShortLabel="@string/shortcut_add_expense_short"
      android:shortcutLongLabel="@string/shortcut_add_expense_long">
    <intent
        android:action="android.intent.action.VIEW"
        android:data="moneymanager://quick-add?type=expense" />
  </shortcut>
  <shortcut
      android:shortcutId="add_income"
      android:enabled="true"
      android:icon="@drawable/ic_shortcut_income"
      android:shortcutShortLabel="@string/shortcut_add_income_short"
      android:shortcutLongLabel="@string/shortcut_add_income_long">
    <intent
        android:action="android.intent.action.VIEW"
        android:data="moneymanager://quick-add?type=income" />
  </shortcut>
</shortcuts>
`;

const SHORTCUTS_STRINGS_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="shortcut_add_expense_short">Add expense</string>
  <string name="shortcut_add_expense_long">Add expense</string>
  <string name="shortcut_add_income_short">Add income</string>
  <string name="shortcut_add_income_long">Add income</string>
</resources>
`;

// Official Material Icons glyphs (Apache-2.0) — avoids bundling an icon font
// or raster assets just for two launcher-shortcut icons.
const ICON_REMOVE_CIRCLE_PATH =
  "M7 11v2h10v-2H7zm5-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z";
const ICON_ADD_CIRCLE_PATH =
  "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z";

function vectorDrawable(fillColor: string, pathData: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
  <path
      android:fillColor="${fillColor}"
      android:pathData="${pathData}"/>
</vector>
`;
}

function writeResFile(resDir: string, relativePath: string, contents: string) {
  const filePath = path.join(resDir, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

/**
 * Long-press app-icon static shortcuts ("Add expense" / "Add income") that deep
 * link into the existing `moneymanager://quick-add` route — no native shortcut
 * library needed, since Android resolves the intent via the deep-link scheme's
 * own intent-filter already registered on MainActivity by `expo.scheme`.
 */
const withAndroidShortcuts: ConfigPlugin = (config) => {
  config = withDangerousMod(config, [
    "android",
    async (dangerousConfig) => {
      const resDir = path.join(
        dangerousConfig.modRequest.platformProjectRoot,
        "app/src/main/res"
      );
      writeResFile(resDir, "xml/shortcuts.xml", SHORTCUTS_XML);
      writeResFile(resDir, "values/shortcuts_strings.xml", SHORTCUTS_STRINGS_XML);
      writeResFile(
        resDir,
        "drawable/ic_shortcut_expense.xml",
        vectorDrawable("#E53935", ICON_REMOVE_CIRCLE_PATH)
      );
      writeResFile(
        resDir,
        "drawable/ic_shortcut_income.xml",
        vectorDrawable("#2E7D32", ICON_ADD_CIRCLE_PATH)
      );
      return dangerousConfig;
    },
  ]);

  return withAndroidManifest(config, (manifestConfig) => {
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(
      manifestConfig.modResults
    );
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainActivity,
      "android.app.shortcuts",
      "@xml/shortcuts",
      "resource"
    );
    return manifestConfig;
  });
};

export default withAndroidShortcuts;
