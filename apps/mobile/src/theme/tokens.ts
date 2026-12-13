/**
 * KashMap "Calm Editorial Fintech" tokens (Stitch design system) for apps/mobile ONLY.
 *
 * This intentionally breaks the previous "mirror apps/web's tokens exactly" rule (see the
 * old header comment in global.css) — a deliberate, confirmed decision, not an oversight.
 * apps/web is untouched; do not port these values back into apps/web/src/app/globals.css.
 *
 * Every numeric/color value used anywhere in apps/mobile should trace back to this file.
 * Nothing here is a lint-enforced rule (RN has no build-time token linter), so treat it as
 * the single reviewed source of truth: if a screen needs a color or size not listed here,
 * add it here first, then use it — don't inline a hex or a raw number in a component.
 */

// ---------------------------------------------------------------------------
// Spacing
// ---------------------------------------------------------------------------
// A 4pt base unit with an 8pt rhythm from 8 upward — not a strict "8-point grid" (4 and 12
// both appear), naming it accurately here since a mislabeled grid is worse than an honest one.
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

// ---------------------------------------------------------------------------
// Border radius
// ---------------------------------------------------------------------------
// Categorized by surface, not one blanket value — the previous tailwind.config.js used a
// single 16px ("rounded-2xl") for cards, buttons, AND inputs alike. Dialog and bottom sheet
// deliberately get different values (28 vs 24): a centered dialog reads as a more contained,
// "harder" object than a sheet that's anchored to the bottom edge, and treating them as one
// "modal" radius was the original brief contradicting itself between two sections.
export const radius = {
  card: 24,
  nested: 16,
  button: 9999,
  chip: 9999,
  toggle: 9999,
  input: 12,
  iconBadge: 12,
  bottomSheet: 24,
  dialog: 28,
  pill: 9999,
} as const;

// ---------------------------------------------------------------------------
// Typography
// ---------------------------------------------------------------------------
// Font: Inter (loaded via @expo-google-fonts/inter — see app/_layout.tsx's font-loading
// gate). Falls back to the OS default (Roboto/San Francisco) for the single frame before
// fonts finish loading, and forever if font loading ever fails — never a blank screen.
export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  display: "CrimsonPro_600SemiBold",
  mono: "SourceCodePro_500Medium",
  monoSemibold: "SourceCodePro_600SemiBold",
} as const;

/** Stitch "KashMap — Calm Editorial Fintech" type scale. Crimson Pro is reserved for hero
 * net-worth figures, Source Code Pro for every amount, percentage and date. */
export const typography = {
  displayLg: { size: 32, lineHeight: 36, family: fontFamily.display, letterSpacing: -0.4 },
  displayMd: { size: 28, lineHeight: 32, family: fontFamily.display, letterSpacing: -0.3 },
  headlineLg: { size: 24, lineHeight: 30, family: fontFamily.semibold, letterSpacing: -0.3 },
  headlineMd: { size: 20, lineHeight: 26, family: fontFamily.semibold, letterSpacing: -0.2 },
  titleLg: { size: 18, lineHeight: 24, family: fontFamily.semibold, letterSpacing: -0.15 },
  titleMd: { size: 16, lineHeight: 22, family: fontFamily.semibold, letterSpacing: -0.1 },
  bodyLg: { size: 15, lineHeight: 22, family: fontFamily.regular, letterSpacing: 0 },
  bodyMd: { size: 14, lineHeight: 20, family: fontFamily.regular, letterSpacing: 0 },
  labelLg: { size: 14, lineHeight: 20, family: fontFamily.medium, letterSpacing: 0 },
  labelMd: { size: 12, lineHeight: 16, family: fontFamily.medium, letterSpacing: 0 },
  labelSm: { size: 11, lineHeight: 14, family: fontFamily.medium, letterSpacing: 0 },
  monoLg: { size: 18, lineHeight: 24, family: fontFamily.monoSemibold, letterSpacing: -0.2 },
  monoMd: { size: 14, lineHeight: 20, family: fontFamily.mono, letterSpacing: -0.1 },
  monoSm: { size: 12, lineHeight: 16, family: fontFamily.mono, letterSpacing: 0 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** RN's fontVariant for aligned digit columns — apply to every currency/amount Text. */
export const tabularNums = { fontVariant: ["tabular-nums"] as const };

// ---------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------
export const motion = {
  duration: {
    press: 120,
    fast: 150,
    base: 200,
    sheet: 250,
    chart: 250,
    slow: 300,
  },
  /** Sheet entrance: cubic-bezier(0.2, 0.9, 0.3, 1.0) per the Stitch motion spec. */
  easeOut: { x1: 0.2, y1: 0.9, x2: 0.3, y2: 1 },
  /** Chart and progress reveal: cubic-bezier(0.2, 0, 0, 1). */
  reveal: { x1: 0.2, y1: 0, x2: 0, y2: 1 },
  /** Exit is deliberately faster and not a mirrored entrance. */
  easeIn: { x1: 0.4, y1: 0, x2: 1, y2: 1 },
  /** List stagger: 30ms per item, capped so long lists never feel slow. */
  staggerDelayMs: 30,
  staggerMaxItems: 8,
  pressScale: 0.97,
  pressOpacity: 0.85,
} as const;

// ---------------------------------------------------------------------------
// Accent palette
// ---------------------------------------------------------------------------
// Each accent has a distinct light-mode and dark-mode primary: dark-mode hexes are tuned for
// legibility on black and fail 3:1 contrast as fills on a white surface.
export type AccentKey = "emerald" | "plum" | "mint";

interface AccentDefinition {
  label: string;
  light: { primary: string; onPrimary: string; container: string; onContainer: string };
  dark: { primary: string; onPrimary: string; container: string; onContainer: string };
}

/** Stitch's three swatches. Emerald is the brand accent; plum and mint are user options. */
export const accents: Record<AccentKey, AccentDefinition> = {
  emerald: {
    label: "Emerald",
    light: { primary: "#15803D", onPrimary: "#FFFFFF", container: "#E8F7EC", onContainer: "#0B4622" },
    dark: { primary: "#22C55E", onPrimary: "#052E16", container: "#14532D", onContainer: "#DCFCE7" },
  },
  plum: {
    label: "Plum",
    light: { primary: "#8E24AA", onPrimary: "#FFFFFF", container: "#F5E8FA", onContainer: "#55006A" },
    dark: { primary: "#CE64E8", onPrimary: "#340042", container: "#4A0E5C", onContainer: "#F5D0FE" },
  },
  mint: {
    label: "Mint",
    light: { primary: "#2E7D32", onPrimary: "#FFFFFF", container: "#B8E986", onContainer: "#102A12" },
    dark: { primary: "#98F5A6", onPrimary: "#062E11", container: "#1B3B22", onContainer: "#D1FAE5" },
  },
};

export const DEFAULT_ACCENT: AccentKey = "emerald";

/** Plum secondary: segmented controls, active filter chips. Fixed, never follows the accent. */
export const secondary = {
  light: { secondary: "#8E24AA", onSecondary: "#FFFFFF", container: "#F5E8FA", onContainer: "#55006A" },
  dark: { secondary: "#CE64E8", onSecondary: "#340042", container: "#4A0E5C", onContainer: "#F5D0FE" },
} as const;

/** Highlight metric cards and chart series. */
export const tints = {
  mint: "#B8E986",
  mintGlow: "#98F5A6",
  lavender: "#B09FFF",
} as const;

// ---------------------------------------------------------------------------
// Semantic colors — intentionally NEVER derived from the selected accent
// ---------------------------------------------------------------------------
// If these were tied to the user's accent choice, picking "Mint" would make every primary
// button read as "income" and picking "Inferno" would make every primary action read as
// "expense" — a real collision this app can't afford, since green/red already mean
// income/expense throughout the transaction and budget screens.
export const semantic = {
  light: {
    success: "#15803D",
    successForeground: "#FFFFFF",
    successSubtle: "#E8F7EC",
    warning: "#B45309",
    warningForeground: "#FFFFFF",
    warningSubtle: "#FEF3C7",
    destructive: "#DC2626",
    destructiveForeground: "#FFFFFF",
    destructiveSubtle: "#FEE2E2",
    info: "#1D4ED8",
    infoForeground: "#FFFFFF",
    infoSubtle: "#E0E7FF",
  },
  dark: {
    success: "#22C55E",
    successForeground: "#052E16",
    successSubtle: "#0F2E1B",
    warning: "#FBBF24",
    warningForeground: "#451A03",
    warningSubtle: "#3A2A08",
    destructive: "#F87171",
    destructiveForeground: "#450A0A",
    destructiveSubtle: "#3B1212",
    info: "#93C5FD",
    infoForeground: "#0B1A33",
    infoSubtle: "#13233F",
  },
} as const;

// ---------------------------------------------------------------------------
// Neutral surfaces — three tiers: light, dark, amoled
// ---------------------------------------------------------------------------
// AMOLED is modeled as a *variant of dark* (a "Use pure black" toggle, same pattern as the
// reference AirPlay screenshot's own "Use Black" switch) rather than a third NativeWind
// color-scheme class — dark's own text/border/semantic tokens carry over unchanged, only
// background/card/border get swapped to their AMOLED-specific values.
export const neutrals = {
  light: {
    background: "#F7F8F6",
    card: "#FFFFFF",
    foreground: "#111412",
    mutedForeground: "#4B544D",
    border: "#DFE4DD",
  },
  dark: {
    background: "#0B0C0B",
    card: "#161816",
    foreground: "#F4F6F4",
    mutedForeground: "#A3ABA5",
    border: "#2A2D2A",
  },
  amoled: {
    background: "#000000",
    card: "#121212",
    foreground: "#F4F6F4",
    mutedForeground: "#A3ABA5",
    border: "#262626",
  },
} as const;

// ---------------------------------------------------------------------------
// Material 3 (M3) Design Tokens — extracted from Material 3 Design Kit
// ---------------------------------------------------------------------------

export const m3Radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 28,
  full: 9999,
} as const;

export const m3Typescale = {
  displayLarge: { size: 57, lineHeight: 64, family: fontFamily.regular, letterSpacing: -0.25 },
  displayMedium: { size: 45, lineHeight: 52, family: fontFamily.regular, letterSpacing: 0 },
  displaySmall: { size: 36, lineHeight: 44, family: fontFamily.regular, letterSpacing: 0 },
  headlineLarge: { size: 32, lineHeight: 40, family: fontFamily.bold, letterSpacing: 0 },
  headlineMedium: { size: 28, lineHeight: 36, family: fontFamily.semibold, letterSpacing: 0 },
  headlineSmall: { size: 24, lineHeight: 32, family: fontFamily.semibold, letterSpacing: 0 },
  titleLarge: { size: 22, lineHeight: 28, family: fontFamily.regular, letterSpacing: 0 },
  titleMedium: { size: 16, lineHeight: 24, family: fontFamily.medium, letterSpacing: 0.15 },
  titleSmall: { size: 14, lineHeight: 20, family: fontFamily.medium, letterSpacing: 0.1 },
  bodyLarge: { size: 16, lineHeight: 24, family: fontFamily.regular, letterSpacing: 0.5 },
  bodyMedium: { size: 14, lineHeight: 20, family: fontFamily.regular, letterSpacing: 0.25 },
  bodySmall: { size: 12, lineHeight: 16, family: fontFamily.regular, letterSpacing: 0.4 },
  labelLarge: { size: 14, lineHeight: 20, family: fontFamily.medium, letterSpacing: 0.1 },
  labelMedium: { size: 12, lineHeight: 16, family: fontFamily.medium, letterSpacing: 0.5 },
  labelSmall: { size: 11, lineHeight: 16, family: fontFamily.medium, letterSpacing: 0.5 },
} as const;

export const m3Surfaces = {
  light: {
    surface: "#F7F8F6",
    surfaceDim: "#E8ECE7",
    surfaceBright: "#FFFFFF",
    surfaceContainerLowest: "#FFFFFF",
    surfaceContainerLow: "#F3F5F2",
    surfaceContainer: "#ECEFE9",
    surfaceContainerHigh: "#E4E8E1",
    surfaceContainerHighest: "#DCE1D9",
    onSurface: "#111412",
    onSurfaceVariant: "#4B544D",
    outline: "#737C75",
    outlineVariant: "#DFE4DD",
  },
  dark: {
    surface: "#0B0C0B",
    surfaceDim: "#0B0C0B",
    surfaceBright: "#242624",
    surfaceContainerLowest: "#070807",
    surfaceContainerLow: "#161816",
    surfaceContainer: "#1C1E1C",
    surfaceContainerHigh: "#222522",
    surfaceContainerHighest: "#2B2E2B",
    onSurface: "#F4F6F4",
    onSurfaceVariant: "#A3ABA5",
    outline: "#78807A",
    outlineVariant: "#2A2D2A",
  },
  amoled: {
    surface: "#000000",
    surfaceDim: "#000000",
    surfaceBright: "#1A1A1A",
    surfaceContainerLowest: "#000000",
    surfaceContainerLow: "#121212",
    surfaceContainer: "#161616",
    surfaceContainerHigh: "#1A1A1A",
    surfaceContainerHighest: "#242424",
    onSurface: "#F4F6F4",
    onSurfaceVariant: "#A3ABA5",
    outline: "#78807A",
    outlineVariant: "#262626",
  },
} as const;

export const m3Motion = {
  easing: {
    emphasized: { x1: 0.2, y1: 0.0, x2: 0.0, y2: 1.0 },
    emphasizedDecelerate: { x1: 0.05, y1: 0.7, x2: 0.1, y2: 1.0 },
    emphasizedAccelerate: { x1: 0.3, y1: 0.0, x2: 0.8, y2: 0.15 },
    standard: { x1: 0.2, y1: 0.0, x2: 0.0, y2: 1.0 },
    standardDecelerate: { x1: 0.0, y1: 0.0, x2: 0.2, y2: 1.0 },
    standardAccelerate: { x1: 0.3, y1: 0.0, x2: 1.0, y2: 1.0 },
  },
  duration: {
    short1: 50,
    short2: 100,
    short3: 150,
    short4: 200,
    medium1: 250,
    medium2: 300,
    medium3: 350,
    medium4: 400,
    long1: 450,
    long2: 500,
    long3: 550,
    long4: 600,
  },
} as const;

export type ThemeMode = "light" | "dark";
