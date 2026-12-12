import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { formatSmartINR } from "@/components/common/AmountText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";
import type { BadgeTone } from "@/lib/badgeTones";

export interface KpiStatItem {
  label: string;
  icon: LucideIcon;
  tone?: BadgeTone;
  value: number | string;
  onPress?: () => void;
}

interface ToneColors {
  text: string;
  chipBackground: string;
}

function toneColors(tone: BadgeTone, theme: ResolvedTheme): ToneColors {
  switch (tone) {
    case "success":
      return { text: theme.success, chipBackground: theme.successSubtle };
    case "destructive":
      return { text: theme.destructive, chipBackground: theme.destructiveSubtle };
    case "warning":
      return { text: theme.warning, chipBackground: theme.warningSubtle };
    case "info":
      return { text: theme.info, chipBackground: theme.infoSubtle };
    default:
      return { text: theme.foreground, chipBackground: theme.surfaceContainer };
  }
}

/** One bordered card holding a 2x2 grid, separated by hairline dividers. */
export function KpiGrid({ items }: { items: KpiStatItem[] }) {
  const { theme } = useTheme();
  const rows = [items.slice(0, 2), items.slice(2, 4)];

  return (
    <View
      className="overflow-hidden rounded-2xl border bg-card"
      style={{ borderColor: theme.border }}
    >
      {rows.map((row, rowIndex) => (
        <View
          key={rowIndex}
          className="flex-row"
          style={{ borderTopWidth: rowIndex === 0 ? 0 : 1, borderTopColor: theme.border }}
        >
          {row.map(({ label, icon: Icon, tone = "neutral", value, onPress }, colIndex) => {
            const colors = toneColors(tone, theme);
            const text = typeof value === "number" ? formatSmartINR(value) : value;
            return (
              <Pressable
                key={label}
                onPress={onPress}
                disabled={!onPress}
                accessibilityRole={onPress ? "button" : undefined}
                accessibilityLabel={`${label} ${text}`}
                className="flex-1 gap-2 p-4 active:bg-surface-container-low"
                style={{ borderLeftWidth: colIndex === 0 ? 0 : 1, borderLeftColor: theme.border }}
              >
                <View className="flex-row items-center justify-between">
                  <AppText className="text-sm text-muted-foreground" numberOfLines={1}>
                    {label}
                  </AppText>
                  <View
                    className="size-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: colors.chipBackground }}
                  >
                    <Icon size={15} color={colors.text} />
                  </View>
                </View>
                <AppText
                  style={{ fontSize: 18, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] }}
                  numberOfLines={1}
                >
                  {text}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
