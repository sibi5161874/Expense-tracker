import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

/**
 * Resolved-hex color access for places that need a literal color string (SVG fills, icon
 * `color` props, chart series) rather than a NativeWind className.
 */
export type ColorToken =
  | "background"
  | "foreground"
  | "card"
  | "primary"
  | "primaryForeground"
  | "mutedForeground"
  | "accentForeground"
  | "accent2"
  | "accent2Foreground"
  | "destructive"
  | "success"
  | "warning"
  | "warningForeground"
  | "info"
  | "border"
  | "chart1"
  | "chart2"
  | "chart3"
  | "chart4"
  | "chart5"
  | "surfaceContainerLowest"
  | "surfaceContainerLow"
  | "surfaceContainer"
  | "surfaceContainerHigh"
  | "surfaceContainerHighest"
  | "onSurface"
  | "onSurfaceVariant"
  | "outline"
  | "outlineVariant"
  | "primaryContainer"
  | "onPrimaryContainer";

/** Stitch chart series order: emerald, lavender, plum, mint, neutral outline. */
function chartPalette(theme: ResolvedTheme): [string, string, string, string, string] {
  return [theme.primary, theme.lavenderTint, theme.secondary, theme.mintTint, theme.outline];
}

function resolveColor(theme: ResolvedTheme, token: ColorToken): string {
  const [chart1, chart2, chart3, chart4, chart5] = chartPalette(theme);
  const map: Record<ColorToken, string> = {
    background: theme.background,
    foreground: theme.foreground,
    card: theme.card,
    primary: theme.primary,
    primaryForeground: theme.onPrimary,
    mutedForeground: theme.mutedForeground,
    accentForeground: theme.primary,
    accent2: theme.secondary,
    accent2Foreground: theme.onSecondary,
    destructive: theme.destructive,
    success: theme.success,
    warning: theme.warning,
    warningForeground: theme.warningForeground,
    info: theme.info,
    border: theme.border,
    chart1,
    chart2,
    chart3,
    chart4,
    chart5,
    surfaceContainerLowest: theme.surfaceContainerLowest,
    surfaceContainerLow: theme.surfaceContainerLow,
    surfaceContainer: theme.surfaceContainer,
    surfaceContainerHigh: theme.surfaceContainerHigh,
    surfaceContainerHighest: theme.surfaceContainerHighest,
    onSurface: theme.onSurface,
    onSurfaceVariant: theme.onSurfaceVariant,
    outline: theme.outline,
    outlineVariant: theme.outlineVariant,
    primaryContainer: theme.primaryContainer,
    onPrimaryContainer: theme.onPrimaryContainer,
  };
  return map[token];
}

export function useThemeColor(token: ColorToken): string {
  const { theme } = useTheme();
  return resolveColor(theme, token);
}

export function useChartPalette(): string[] {
  const { theme } = useTheme();
  return chartPalette(theme);
}
