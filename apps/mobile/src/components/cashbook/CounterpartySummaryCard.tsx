import { View } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { formatINR } from "@repo/shared/utils/currency";
import { AppText } from "@/components/common/AppText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

interface CounterpartySummaryCardProps {
  counterparty: string;
  totalGiven: number;
  totalReceived: number;
  netBalance: number;
  hasOverdue: boolean;
  showDivider?: boolean;
}

interface BalanceStyle {
  label: string;
  sign: string;
}

function describeBalance(netBalance: number): BalanceStyle {
  if (netBalance > 0) return { label: "Owes you", sign: "+" };
  if (netBalance < 0) return { label: "You owe", sign: "-" };
  return { label: "Settled", sign: "" };
}

function balanceColors(netBalance: number, theme: ResolvedTheme): { tone: string; toneSubtle: string } {
  if (netBalance > 0) return { tone: theme.success, toneSubtle: theme.successSubtle };
  if (netBalance < 0) return { tone: theme.destructive, toneSubtle: theme.destructiveSubtle };
  return { tone: theme.mutedForeground, toneSubtle: theme.surfaceContainer };
}

/** One person row inside the People card; the parent owns the border and radius. */
export function CounterpartySummaryCard({
  counterparty,
  netBalance,
  hasOverdue,
  showDivider = false,
}: CounterpartySummaryCardProps) {
  const { theme } = useTheme();
  const { label, sign } = describeBalance(netBalance);
  const { tone, toneSubtle } = balanceColors(netBalance, theme);
  const initials = counterparty.trim().slice(0, 2).toUpperCase();

  return (
    <View
      className="min-h-[72px] flex-row items-center gap-3 px-4 py-3"
      style={{ borderTopWidth: showDivider ? 1 : 0, borderTopColor: theme.border }}
    >
      <View className="size-11 items-center justify-center rounded-full" style={{ backgroundColor: toneSubtle }}>
        <AppText style={{ fontSize: 14, fontWeight: "600", color: tone }}>{initials}</AppText>
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-1.5">
          <AppText className="text-base font-semibold text-foreground" numberOfLines={1}>
            {counterparty}
          </AppText>
          {hasOverdue && <AlertTriangle size={14} color={theme.warning} />}
        </View>
        <View className="self-start rounded-full px-2.5 py-0.5" style={{ backgroundColor: toneSubtle }}>
          <AppText style={{ fontSize: 12, fontWeight: "500", color: tone }}>{label}</AppText>
        </View>
      </View>
      <View className="items-end">
        <AppText style={{ fontSize: 15, fontWeight: "600", color: tone, fontVariant: ["tabular-nums"] }}>
          {sign}
          {formatINR(Math.abs(netBalance))}
        </AppText>
        {hasOverdue && <AppText className="text-xs" style={{ color: theme.warning }}>Overdue</AppText>}
      </View>
    </View>
  );
}
