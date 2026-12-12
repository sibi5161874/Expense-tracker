import { Pressable, View } from "react-native";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Trash2 } from "lucide-react-native";
import { formatINR } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

export interface TransactionListItemData {
  id: string;
  date: string;
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  categoryName: string | null;
  accountName: string | null;
  notes: string | null;
}

interface TransactionListItemProps {
  transaction: TransactionListItemData;
  onPress: (id: string) => void;
  onDelete: (id: string) => void;
  showDivider?: boolean;
}

interface TypeStyle {
  icon: typeof ArrowUpRight;
  tint: (theme: ResolvedTheme) => string;
  tile: (theme: ResolvedTheme) => string;
  sign: string;
}

const TYPE_STYLES: Record<TransactionListItemData["type"], TypeStyle> = {
  Expense: {
    icon: ArrowUpRight,
    tint: (theme) => theme.destructive,
    tile: (theme) => theme.destructiveSubtle,
    sign: "-",
  },
  Income: {
    icon: ArrowDownLeft,
    tint: (theme) => theme.success,
    tile: (theme) => theme.successSubtle,
    sign: "+",
  },
  Transfer: {
    icon: ArrowLeftRight,
    tint: (theme) => theme.primary,
    tile: (theme) => theme.primaryContainer,
    sign: "",
  },
};

function buildTitle(transaction: TransactionListItemData): string {
  const category =
    transaction.categoryName ?? (transaction.type === "Transfer" ? "Transfer" : "Uncategorized");
  const note = transaction.notes?.trim();
  return note ? `${category} · ${note}` : category;
}

/** One row inside a day group card; the group owns the border and radius. */
export function TransactionListItem({
  transaction,
  onPress,
  onDelete,
  showDivider = false,
}: TransactionListItemProps) {
  const { theme } = useTheme();
  const style = TYPE_STYLES[transaction.type] ?? TYPE_STYLES.Expense;
  const Icon = style.icon;

  return (
    <Pressable
      onPress={() => onPress(transaction.id)}
      accessibilityRole="button"
      className="min-h-[68px] flex-row items-center gap-3 pl-4 pr-1 active:bg-surface-container-low"
      style={{ borderTopWidth: showDivider ? 1 : 0, borderTopColor: theme.border }}
    >
      <View
        className="size-10 items-center justify-center rounded-xl"
        style={{ backgroundColor: style.tile(theme) }}
      >
        <Icon size={18} color={style.tint(theme)} />
      </View>

      <View className="flex-1 gap-0.5 py-3">
        <AppText className="text-sm font-semibold text-foreground" numberOfLines={1}>
          {buildTitle(transaction)}
        </AppText>
        {transaction.accountName ? (
          <AppText className="text-xs text-muted-foreground" numberOfLines={1}>
            {transaction.accountName}
          </AppText>
        ) : null}
      </View>

      <AppText
        style={{ fontSize: 14, fontWeight: "600", color: style.tint(theme), fontVariant: ["tabular-nums"] }}
      >
        {style.sign}
        {formatINR(transaction.amount)}
      </AppText>

      <Pressable
        hitSlop={4}
        onPress={() => onDelete(transaction.id)}
        accessibilityRole="button"
        accessibilityLabel="Delete transaction"
        className="size-11 items-center justify-center rounded-full active:bg-destructive/15"
      >
        <Trash2 size={16} color={theme.mutedForeground} />
      </Pressable>
    </Pressable>
  );
}
