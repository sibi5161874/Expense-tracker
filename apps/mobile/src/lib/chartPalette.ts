import type { RingSegment } from "@/components/dashboard/RingBreakdown";
import type { ResolvedTheme } from "@/theme/ThemeProvider";

/** Stitch chart order: emerald, plum, mint, lavender, outline. */
export function chartPalette(theme: ResolvedTheme): string[] {
  return [theme.primary, theme.secondary, theme.mintTint, theme.lavenderTint, theme.outline];
}

/** Top four categories by value plus an "Other" slice, as ring segments with whole-number shares. */
export function categorySegments(breakdown: Array<{ name: string; value: number }>, palette: string[], top = 4): RingSegment[] {
  const sorted = [...breakdown].filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, c) => sum + c.value, 0);
  if (total === 0) return [];
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((sum, c) => sum + c.value, 0);
  const rows = rest > 0 ? [...head, { name: "Other", value: rest }] : head;
  return rows.map((row, index) => ({
    key: row.name,
    label: row.name,
    pct: Math.round((row.value / total) * 100),
    color: palette[index % palette.length]!,
  }));
}
