import { Pressable, View } from "react-native";
import { ArrowDownRight, ArrowUpRight, ArrowLeftRight } from "lucide-react-native";
import { formatINR } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

export interface RecentActivityItem {
  id: string;
  date: string;
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  title: string;
  subtitle: string;
}

const ICONS = { Income: ArrowUpRight, Expense: ArrowDownRight, Transfer: ArrowLeftRight } as const;

const AMOUNT_COLOR: Record<RecentActivityItem["type"], (theme: ResolvedTheme) => string> = {
  Income: (theme) => theme.success,
  Expense: (theme) => theme.destructive,
  Transfer: (theme) => theme.foreground,
};
const SIGN: Record<RecentActivityItem["type"], string> = { Income: "+", Expense: "-", Transfer: "" };

function formatShortDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function RecentActivityList({
  items,
  onPressItem,
}: {
  items: RecentActivityItem[];
  onPressItem: () => void;
}) {
  const { theme } = useTheme();

  if (items.length === 0) {
    return (
      <View className="rounded-2xl border bg-card p-4" style={{ borderColor: theme.border }}>
        <AppText className="text-sm text-muted-foreground">
          No transactions yet. Use quick add above to log your first one.
        </AppText>
      </View>
    );
  }

  return (
    <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
      {items.map((item, index) => {
        const Icon = ICONS[item.type];
        const amountColor = AMOUNT_COLOR[item.type](theme);
        const sign = SIGN[item.type];
        return (
          <Pressable
            key={item.id}
            onPress={onPressItem}
            accessibilityRole="button"
            className="min-h-[64px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-container-low"
            style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.border }}
          >
            <View
              className="size-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: theme.surfaceContainer }}
            >
              <Icon size={18} color={theme.mutedForeground} />
            </View>
            <View className="flex-1">
              <AppText className="text-sm font-semibold" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText className="text-xs text-muted-foreground" numberOfLines={1}>
                {item.subtitle}
              </AppText>
            </View>
            <View className="items-end">
              <AppText
                style={{ fontSize: 14, fontWeight: "600", color: amountColor, fontVariant: ["tabular-nums"] }}
              >
                {sign}
                {formatINR(item.amount)}
              </AppText>
              <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatShortDate(item.date)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
