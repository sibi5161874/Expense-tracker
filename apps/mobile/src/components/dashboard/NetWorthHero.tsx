import { Pressable, View } from "react-native";
import { TrendingDown, TrendingUp } from "lucide-react-native";
import type { NetWorthBreakdown } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { usePrivacy } from "@/lib/privacy";
import type { NetWorthChange } from "@/lib/dashboardAllocation";
import { useTheme } from "@/theme/ThemeProvider";

interface NetWorthHeroProps {
  breakdown: NetWorthBreakdown;
  change: NetWorthChange | null;
  onPressItem?: (key: SummaryKey) => void;
}

export type SummaryKey = "assets" | "portfolioValue" | "liabilitiesTotal";

function formatChange(change: NetWorthChange, money: (value: number) => string, masked: boolean): string {
  const sign = change.amount >= 0 ? "+" : "-";
  const amount = masked ? money(change.amount) : `${sign}${money(Math.abs(change.amount))}`;
  if (change.pct === null) return `${amount} this month`;
  const pct = `${change.pct >= 0 ? "+" : ""}${change.pct.toFixed(1)}%`;
  return `${amount} (${pct}) this month`;
}

/** Stitch hero: display-serif net worth, a month-change pill, and a hairline 3-column strip. */
export function NetWorthHero({ breakdown, change, onPressItem }: NetWorthHeroProps) {
  const { theme } = useTheme();
  const { masked } = usePrivacy();
  const money = useMoneyFormatter();
  const assetsTotal = breakdown.netWorth + breakdown.liabilitiesTotal;

  const columns: Array<{ key: SummaryKey; label: string; value: number; danger: boolean }> = [
    { key: "assets", label: "Assets", value: assetsTotal, danger: false },
    { key: "portfolioValue", label: "Investments", value: breakdown.portfolioValue, danger: false },
    { key: "liabilitiesTotal", label: "Liabilities", value: breakdown.liabilitiesTotal, danger: breakdown.liabilitiesTotal > 0 },
  ];

  const isUp = (change?.amount ?? 0) >= 0;
  const ChangeIcon = isUp ? TrendingUp : TrendingDown;
  const changeColor = isUp ? theme.onPrimaryContainer : theme.destructive;
  const changeBg = isUp ? theme.primaryContainer : theme.destructiveSubtle;

  return (
    <View className="gap-4">
      <View className="gap-1">
        <AppText variant="labelLg" className="text-on-surface-variant">
          Total net worth
        </AppText>
        <AmountText
          value={breakdown.netWorth}
          colorBySign={false}
          variant="displayLg"
          className="text-on-surface"
        />
        {change ? (
          <View
            className="mt-1 flex-row items-center gap-1.5 self-start rounded-full px-3 py-1"
            style={{ backgroundColor: changeBg }}
          >
            <ChangeIcon size={14} color={changeColor} />
            <AppText variant="monoSm" style={{ color: changeColor }}>
              {formatChange(change, money, masked)}
            </AppText>
          </View>
        ) : null}
      </View>

      <View className="flex-row border-t pt-4" style={{ borderTopColor: theme.outlineVariant }}>
        {columns.map(({ key, label, value, danger }, index) => (
          <Pressable
            key={key}
            onPress={() => onPressItem?.(key)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${money(value, true)}`}
            className="min-h-[44px] flex-1 gap-0.5 active:opacity-70"
            style={{
              paddingLeft: index === 0 ? 0 : 12,
              paddingRight: index === columns.length - 1 ? 0 : 12,
              borderLeftWidth: index === 0 ? 0 : 1,
              borderLeftColor: theme.outlineVariant,
            }}
          >
            <AppText variant="labelMd" className="text-on-surface-variant">
              {label}
            </AppText>
            <AmountText
              value={value}
              compact
              colorBySign={false}
              variant="monoMd"
              className={danger ? "text-destructive" : "text-on-surface"}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
