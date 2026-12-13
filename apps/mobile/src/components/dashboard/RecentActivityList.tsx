import { Pressable, View } from "react-native";
import {
  ArrowLeftRight,
  Car,
  Coffee,
  HeartPulse,
  Home,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { EmptyState } from "@/components/common/EmptyState";
import { useTheme } from "@/theme/ThemeProvider";

export interface RecentActivityItem {
  id: string;
  date: string;
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  title: string;
  subtitle: string;
  category: string | null;
}

const CATEGORY_ICONS: Array<{ pattern: RegExp; icon: LucideIcon }> = [
  { pattern: /coffee|dining|food|restaurant|cafe/i, icon: Coffee },
  { pattern: /grocer|shopping|clothes|amazon/i, icon: ShoppingBag },
  { pattern: /util|electric|power|bill|internet|mobile/i, icon: Zap },
  { pattern: /rent|housing|home/i, icon: Home },
  { pattern: /fuel|petrol|travel|transport|uber|cab/i, icon: Car },
  { pattern: /health|medical|pharma/i, icon: HeartPulse },
  { pattern: /invest|sip|mutual|stock/i, icon: TrendingUp },
  { pattern: /salary|income|freelance|refund|cashback/i, icon: Wallet },
];

function iconFor(item: RecentActivityItem): LucideIcon {
  if (item.type === "Transfer") return ArrowLeftRight;
  const haystack = `${item.category ?? ""} ${item.title}`;
  return CATEGORY_ICONS.find((entry) => entry.pattern.test(haystack))?.icon ?? ReceiptText;
}

function formatShortDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

const SIGNED_VALUE: Record<RecentActivityItem["type"], (amount: number) => number> = {
  Income: (amount) => Math.abs(amount),
  Expense: (amount) => -Math.abs(amount),
  Transfer: (amount) => Math.abs(amount),
};

/** Stitch recent activity: last four rows in one hairline-divided card. */
export function RecentActivityList({
  items,
  onPressItem,
  onAdd,
}: {
  items: RecentActivityItem[];
  onPressItem: () => void;
  onAdd: () => void;
}) {
  const { theme } = useTheme();

  if (items.length === 0) {
    return <EmptyState illustration="transactions" compact primaryAction={{ onPress: onAdd }} />;
  }

  return (
    <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
      {items.map((item, index) => {
        const Icon = iconFor(item);
        const isIncome = item.type === "Income";
        return (
          <Pressable
            key={item.id}
            onPress={onPressItem}
            accessibilityRole="button"
            className="min-h-[64px] flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-container-low"
            style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
          >
            <View
              className="size-10 items-center justify-center rounded-icon-badge"
              style={{ backgroundColor: isIncome ? theme.primaryContainer : theme.surfaceContainer }}
            >
              <Icon size={20} color={isIncome ? theme.onPrimaryContainer : theme.foreground} />
            </View>
            <View className="flex-1">
              <AppText variant="titleMd" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                {item.subtitle}
              </AppText>
            </View>
            <View className="items-end">
              <AmountText
                value={SIGNED_VALUE[item.type](item.amount)}
                showPlus={isIncome}
                colorBySign={item.type !== "Transfer"}
                variant="monoMd"
                className={item.type === "Transfer" ? "text-on-surface" : undefined}
              />
              <AppText variant="monoSm" className="text-on-surface-variant">
                {formatShortDate(item.date)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
