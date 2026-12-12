import { Pressable, View } from "react-native";
import { ArrowDownRight, ArrowUpRight, Trash2 } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { StatusBadge } from "@/components/common/Badge";
import { useThemeColor } from "@/lib/colors";
import { useTheme } from "@/theme/ThemeProvider";
import { investmentActionTone } from "@/lib/badgeTones";

export interface InvestmentLogListItemData {
  id: string;
  date: string;
  symbol: string;
  action: string;
  quantity: number;
  price: number;
  fees: number;
  accountName: string | null;
}

interface InvestmentLogListItemProps {
  investment: InvestmentLogListItemData;
  onPress: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Mobile equivalent of the Investment Log row styled as an elevated card,
 * matching TransactionListItem.
 */
export function InvestmentLogListItem({
  investment,
  onPress,
  onDelete,
}: InvestmentLogListItemProps) {
  const { theme } = useTheme();
  const mutedForeground = useThemeColor("mutedForeground");
  const total = investment.quantity * investment.price + (investment.fees || 0);
  const isBuy = investment.action.toUpperCase() === "BUY";

  return (
    <View className="mb-2.5">
      <Pressable
        onPress={() => onPress(investment.id)}
        accessibilityRole="button"
        className="min-h-[68px] flex-row items-center gap-3 rounded-2xl border bg-card pl-4 pr-1 active:bg-surface-container-low"
        style={{ borderColor: theme.border }}
      >
        <View
          className="size-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: isBuy ? theme.primaryContainer : theme.destructiveSubtle }}
        >
          {isBuy ? (
            <ArrowUpRight size={18} color={theme.primary} />
          ) : (
            <ArrowDownRight size={18} color={theme.destructive} />
          )}
        </View>

        <View className="flex-1 gap-1 py-3">
          <AppText className="text-sm font-semibold text-foreground" numberOfLines={1}>
            {investment.symbol}
            {investment.accountName ? ` · ${investment.accountName}` : ""}
          </AppText>
          <View className="flex-row items-center gap-2">
            <StatusBadge tone={investmentActionTone(investment.action)}>{investment.action}</StatusBadge>
            <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {investment.date}
            </AppText>
          </View>
        </View>

        <AmountText value={total} colorBySign={false} className="text-sm font-semibold text-foreground" />

        <Pressable
          onPress={() => onDelete(investment.id)}
          accessibilityRole="button"
          accessibilityLabel="Delete investment"
          className="size-11 items-center justify-center rounded-full active:bg-destructive/15"
        >
          <Trash2 size={16} color={mutedForeground} />
        </Pressable>
      </Pressable>
    </View>
  );
}
