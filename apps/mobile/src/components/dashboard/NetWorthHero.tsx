import { Pressable, View } from "react-native";
import { formatINR, formatCompactCurrency } from "@repo/shared/utils";
import type { NetWorthBreakdown } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

interface NetWorthHeroProps {
  breakdown: NetWorthBreakdown;
  onPressItem?: (key: string) => void;
}

type SummaryKey = "assets" | "portfolioValue" | "liabilitiesTotal";

export function NetWorthHero({ breakdown, onPressItem }: NetWorthHeroProps) {
  const { theme } = useTheme();
  const assetsTotal = breakdown.netWorth + breakdown.liabilitiesTotal;

  const columns: Array<{ key: SummaryKey; label: string; value: number; color: string }> = [
    { key: "assets", label: "Assets", value: assetsTotal, color: theme.foreground },
    { key: "portfolioValue", label: "Investments", value: breakdown.portfolioValue, color: theme.foreground },
    { key: "liabilitiesTotal", label: "Liabilities", value: breakdown.liabilitiesTotal, color: theme.destructive },
  ];

  return (
    <View className="gap-4">
      <View className="gap-1">
        <AppText className="text-sm font-medium text-muted-foreground">Total net worth</AppText>
        <AppText
          accessibilityLabel={`Total net worth ${formatINR(breakdown.netWorth)}`}
          style={{
            fontSize: 38,
            lineHeight: 44,
            fontWeight: "600",
            letterSpacing: -0.8,
            color: theme.foreground,
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatINR(breakdown.netWorth)}
        </AppText>
      </View>

      <View
        className="flex-row border-t pt-3"
        style={{ borderTopColor: theme.border }}
      >
        {columns.map(({ key, label, value, color }, index) => (
          <Pressable
            key={key}
            onPress={() => onPressItem?.(key)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${formatINR(value)}`}
            className="flex-1 gap-0.5 py-1 active:opacity-70"
            style={{
              paddingLeft: index === 0 ? 0 : 12,
              borderLeftWidth: index === 0 ? 0 : 1,
              borderLeftColor: theme.border,
            }}
          >
            <AppText className="text-xs text-muted-foreground">{label}</AppText>
            <AppText
              style={{ fontSize: 15, fontWeight: "600", color, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
            >
              {formatCompactCurrency(value)}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
