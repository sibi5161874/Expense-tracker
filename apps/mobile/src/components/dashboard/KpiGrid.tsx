import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

export type KpiTone = "primary" | "destructive" | "neutral" | "secondary";

export interface KpiStatItem {
  label: string;
  icon: LucideIcon;
  /** Colours the value text. */
  valueTone: Exclude<KpiTone, "secondary">;
  /** Colours the 28dp icon badge. */
  badgeTone: KpiTone;
  value: number | string;
  showPlus?: boolean;
  onPress?: () => void;
}

interface Swatch {
  fg: string;
  bg: string;
}

function swatch(tone: KpiTone, theme: ResolvedTheme): Swatch {
  switch (tone) {
    case "primary":
      return { fg: theme.onPrimaryContainer, bg: theme.primaryContainer };
    case "destructive":
      return { fg: theme.destructive, bg: theme.destructiveSubtle };
    case "secondary":
      return { fg: theme.onSecondaryContainer, bg: theme.secondaryContainer };
    default:
      return { fg: theme.foreground, bg: theme.surfaceContainer };
  }
}

const VALUE_CLASS: Record<KpiStatItem["valueTone"], string> = {
  primary: "text-primary",
  destructive: "text-destructive",
  neutral: "text-on-surface",
};

/** Stitch monthly summary: one bordered card, 2x2 hairline grid, mono values. */
export function KpiGrid({ items }: { items: KpiStatItem[] }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const rows = [items.slice(0, 2), items.slice(2, 4)];

  return (
    <View
      className="overflow-hidden rounded-card border bg-surface-container-lowest"
      style={{ borderColor: theme.outlineVariant }}
      accessibilityLabel="Monthly summary"
    >
      {rows.map((row, rowIndex) => (
        <View
          key={rowIndex}
          className="flex-row"
          style={{ borderTopWidth: rowIndex === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
        >
          {row.map(({ label, icon: Icon, valueTone, badgeTone, value, showPlus, onPress }, colIndex) => {
            const badge = swatch(badgeTone, theme);
            const prefix = showPlus && typeof value === "number" && value > 0 ? "+" : "";
            const text = typeof value === "number" ? `${prefix}${money(value)}` : value;
            return (
              <Pressable
                key={label}
                onPress={onPress}
                disabled={!onPress}
                accessibilityRole={onPress ? "button" : undefined}
                accessibilityLabel={`${label} ${text}`}
                className="flex-1 flex-row items-start justify-between gap-2 p-4 active:bg-surface-container-low"
                style={{ borderLeftWidth: colIndex === 0 ? 0 : 1, borderLeftColor: theme.outlineVariant }}
              >
                <View className="flex-1 gap-1">
                  <AppText variant="labelMd" className="text-on-surface-variant" numberOfLines={1}>
                    {label}
                  </AppText>
                  <AppText variant="monoMd" className={VALUE_CLASS[valueTone]} numberOfLines={1} adjustsFontSizeToFit>
                    {text}
                  </AppText>
                </View>
                <View className="size-7 items-center justify-center rounded-full" style={{ backgroundColor: badge.bg }}>
                  <Icon size={15} color={badge.fg} />
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
