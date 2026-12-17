import { generatePalette } from "@repo/shared/logic";
import type { RingSegment } from "@/components/dashboard/RingBreakdown";
import type { ResolvedTheme } from "@/theme/ThemeProvider";

/** How many named categories a breakdown ring shows before folding the rest into "Other". */
export const DEFAULT_TOP_CATEGORIES = 6;

/**
 * `count` distinct series colours. The first is the theme's primary so charts still read as
 * the app's own colours; the rest are hue-rotated from it by `generatePalette` and held to 3:1
 * contrast against the card. Grey is left out on purpose — it is reserved for "Other".
 */
export function chartPalette(theme: ResolvedTheme, count: number): string[] {
  const generated = generatePalette(count, { seedHex: theme.primary, mode: theme.mode, backgroundHex: theme.card });
  if (generated.length === 0) return [];
  return [theme.primary, ...generated.slice(1)];
}

/**
 * The top `top` categories by value plus a grey "Other" slice for the remainder, as ring
 * segments with whole-number shares. Pass `Infinity` to show every category.
 */
export function categorySegments(
  breakdown: Array<{ name: string; value: number }>,
  theme: ResolvedTheme,
  top = DEFAULT_TOP_CATEGORIES
): RingSegment[] {
  const sorted = [...breakdown].filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, c) => sum + c.value, 0);
  if (total === 0) return [];
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((sum, c) => sum + c.value, 0);
  const palette = chartPalette(theme, head.length);
  const segments: RingSegment[] = head.map((row, index) => ({
    key: row.name,
    label: row.name,
    pct: Math.round((row.value / total) * 100),
    color: palette[index]!,
  }));
  if (rest <= 0) return segments;
  return [...segments, { key: "Other", label: "Other", pct: Math.round((rest / total) * 100), color: theme.outline }];
}
