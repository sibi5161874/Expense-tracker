import { Pressable, View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { categoryIcon } from "@/lib/categoryIcon";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

export interface TransactionListItemData {
  id: string;
  date: string;
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  categoryName: string | null;
  accountName: string | null;
  toAccountName?: string | null;
  notes: string | null;
}

interface TransactionListItemProps {
  transaction: TransactionListItemData;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  showDivider?: boolean;
}

function tileColors(type: TransactionListItemData["type"], theme: ResolvedTheme): { fg: string; bg: string } {
  switch (type) {
    case "Income":
      return { fg: theme.onPrimaryContainer, bg: theme.primaryContainer };
    case "Transfer":
      return { fg: theme.onSecondaryContainer, bg: theme.secondaryContainer };
    default:
      return { fg: theme.foreground, bg: theme.surfaceContainer };
  }
}

const SIGNED: Record<TransactionListItemData["type"], (amount: number) => number> = {
  Income: (amount) => Math.abs(amount),
  Expense: (amount) => -Math.abs(amount),
  Transfer: (amount) => Math.abs(amount),
};

function buildTitle(t: TransactionListItemData): string {
  const category = t.categoryName ?? (t.type === "Transfer" ? "Transfer" : "Uncategorised");
  const note = t.notes?.trim();
  return note ? `${category} · ${note}` : category;
}

function buildSubtitle(t: TransactionListItemData): string | null {
  if (t.type === "Transfer" && t.toAccountName) return `${t.accountName ?? "Account"} → ${t.toAccountName}`;
  return t.accountName;
}

/** Stitch transaction row: icon tile, title and account, mono amount, then edit and delete
 * as sibling 44dp buttons (never nested inside the row's own pressable). */
export function TransactionListItem({ transaction, onEdit, onDelete, showDivider = false }: TransactionListItemProps) {
  const { theme } = useTheme();
  const Icon = categoryIcon(transaction.type, transaction.categoryName, transaction.notes);
  const tile = tileColors(transaction.type, theme);
  const title = buildTitle(transaction);
  const subtitle = buildSubtitle(transaction);

  return (
    <View
      className="min-h-[72px] flex-row items-center pr-1"
      style={{ borderTopWidth: showDivider ? 1 : 0, borderTopColor: theme.outlineVariant }}
    >
      <Pressable
        onPress={() => onEdit(transaction.id)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${transaction.type.toLowerCase()} ${transaction.amount}. Edit`}
        className="flex-1 flex-row items-center gap-3 py-3.5 pl-4 pr-2 active:bg-surface-container-low"
      >
        <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: tile.bg }}>
          <Icon size={20} color={tile.fg} />
        </View>
        <View className="flex-1">
          <AppText variant="titleMd" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <AmountText
          value={SIGNED[transaction.type](transaction.amount)}
          showPlus={transaction.type === "Income"}
          colorBySign={transaction.type !== "Transfer"}
          variant="monoMd"
          className={transaction.type === "Transfer" ? "text-on-surface" : undefined}
        />
      </Pressable>
      <Pressable
        onPress={() => onEdit(transaction.id)}
        accessibilityRole="button"
        accessibilityLabel="Edit transaction"
        className="size-11 items-center justify-center rounded-full active:bg-surface-container"
      >
        <Pencil size={17} color={theme.mutedForeground} />
      </Pressable>
      <Pressable
        onPress={() => onDelete(transaction.id)}
        accessibilityRole="button"
        accessibilityLabel="Delete transaction"
        className="size-11 items-center justify-center rounded-full active:bg-destructive/15"
      >
        <Trash2 size={17} color={theme.mutedForeground} />
      </Pressable>
    </View>
  );
}
