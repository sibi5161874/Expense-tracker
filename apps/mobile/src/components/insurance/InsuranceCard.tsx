import { memo } from "react";
import { Pressable, View } from "react-native";
import { ShieldCheck, Pencil, Trash2 } from "lucide-react-native";
import type { InsurancePolicy } from "@repo/shared/types";
import { calculateDaysUntilDue, calculatePremiumStatus } from "@repo/shared/logic";
import { formatINR } from "@repo/shared/utils/currency";
import { AppText } from "@/components/common/AppText";
import { StatusBadge } from "@/components/common/Badge";
import { premiumStatusTone } from "@/lib/badgeTones";
import { useTheme } from "@/theme/ThemeProvider";

function formatDueText(daysUntilDue: number): string {
  if (daysUntilDue >= 0) return `Due in ${daysUntilDue}d`;
  return `${Math.abs(daysUntilDue)}d overdue`;
}

function InsuranceCardComponent({
  policy,
  onEdit,
  onDelete,
}: {
  policy: InsurancePolicy;
  onEdit: (policy: InsurancePolicy) => void;
  onDelete: (id: string) => void;
}) {
  const { theme } = useTheme();
  const status = calculatePremiumStatus(policy.premium_due_date);
  const daysUntilDue = calculateDaysUntilDue(policy.premium_due_date);
  const stats = [
    { label: "Coverage", value: formatINR(policy.coverage_amount) },
    { label: "Premium", value: formatINR(policy.premium_amount) },
    { label: "Due", value: formatDueText(daysUntilDue) },
  ];

  return (
    <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="size-10 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primaryContainer }}>
            <ShieldCheck size={18} color={theme.primary} />
          </View>
          <View className="flex-1">
            <AppText className="text-base font-semibold text-foreground" numberOfLines={1}>
              {policy.insurer}
            </AppText>
            <AppText className="text-xs text-muted-foreground" numberOfLines={1}>
              {policy.policy_type} · {policy.policy_number}
            </AppText>
          </View>
        </View>
        <StatusBadge tone={premiumStatusTone(status)}>{status}</StatusBadge>
      </View>

      <View className="flex-row border-t pt-3" style={{ borderTopColor: theme.border }}>
        {stats.map((stat, index) => (
          <View
            key={stat.label}
            className="flex-1 gap-0.5"
            style={{
              paddingLeft: index === 0 ? 0 : 12,
              borderLeftWidth: index === 0 ? 0 : 1,
              borderLeftColor: theme.border,
            }}
          >
            <AppText className="text-xs text-muted-foreground">{stat.label}</AppText>
            <AppText
              style={{ fontSize: 13, fontWeight: "600", color: theme.foreground, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
            >
              {stat.value}
            </AppText>
          </View>
        ))}
      </View>

      <View className="flex-row justify-end gap-2">
        <Pressable
          onPress={() => onEdit(policy)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${policy.insurer} policy`}
          className="min-h-[44px] flex-row items-center gap-1.5 px-3 active:opacity-70"
        >
          <Pencil size={14} color={theme.mutedForeground} />
          <AppText className="text-sm text-muted-foreground">Edit</AppText>
        </Pressable>
        <Pressable
          onPress={() => onDelete(policy.id)}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${policy.insurer} policy`}
          className="min-h-[44px] flex-row items-center gap-1.5 px-3 active:opacity-70"
        >
          <Trash2 size={14} color={theme.mutedForeground} />
          <AppText className="text-sm text-muted-foreground">Delete</AppText>
        </Pressable>
      </View>
    </View>
  );
}

export const InsuranceCard = memo(InsuranceCardComponent);
