import { memo } from "react";
import { Pressable, View } from "react-native";
import { Pencil, Target, Trash2 } from "lucide-react-native";
import type { Goal } from "@repo/shared/types";
import { calculateProgressPct, calculateGoalStatus } from "@repo/shared/logic";
import { formatINR, formatCompactCurrency } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { StatusBadge } from "@/components/common/Badge";
import { ProgressBar } from "@/components/common/ProgressBar";
import { goalStatusTone, type BadgeTone } from "@/lib/badgeTones";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

interface GoalCardProps {
  goal: Goal;
  variant?: "featured" | "tile";
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}

function toneColor(tone: BadgeTone, theme: ResolvedTheme): string {
  const colors: Record<BadgeTone, string> = {
    success: theme.success,
    destructive: theme.destructive,
    warning: theme.warning,
    info: theme.primary,
    neutral: theme.mutedForeground,
  };
  return colors[tone];
}

function formatTargetMonth(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function GoalCardComponent({ goal, variant = "tile", onEdit, onDelete }: GoalCardProps) {
  const { theme } = useTheme();
  const progressPct = calculateProgressPct(goal.saved_amount, goal.target_amount) * 100;
  const status = calculateGoalStatus(goal.saved_amount, goal.target_amount, goal.target_date);
  const tone = goalStatusTone(status);
  const color = toneColor(tone, theme);
  const iconTile = (
    <View className="size-10 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primaryContainer }}>
      <Target size={18} color={theme.primary} />
    </View>
  );

  if (variant === "featured") {
    return (
      <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 flex-row items-center gap-3">
            {iconTile}
            <View className="flex-1">
              <AppText className="text-lg font-semibold text-foreground" numberOfLines={1}>
                {goal.goal_name}
              </AppText>
              <AppText className="text-xs text-muted-foreground">
                Target · {formatTargetMonth(goal.target_date)}
              </AppText>
            </View>
          </View>
          <StatusBadge tone={tone}>{status}</StatusBadge>
        </View>

        <View className="flex-row items-end justify-between gap-2">
          <AppText style={{ fontSize: 22, fontWeight: "600", color: theme.foreground, fontVariant: ["tabular-nums"] }}>
            {formatINR(goal.saved_amount)}
          </AppText>
          <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            of {formatINR(goal.target_amount)} ({progressPct.toFixed(0)}%)
          </AppText>
        </View>
        <ProgressBar value={progressPct} color={color} />

        <View className="flex-row items-center justify-between border-t pt-3" style={{ borderTopColor: theme.border }}>
          <AppText className="text-sm text-muted-foreground">Priority</AppText>
          <AppText className="text-sm font-semibold text-foreground">{goal.priority}</AppText>
        </View>

        <View className="flex-row justify-end gap-2">
          <Pressable
            onPress={() => onEdit(goal)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${goal.goal_name}`}
            className="min-h-[44px] flex-row items-center gap-1.5 px-3 active:opacity-70"
          >
            <Pencil size={14} color={theme.mutedForeground} />
            <AppText className="text-sm text-muted-foreground">Edit</AppText>
          </Pressable>
          <Pressable
            onPress={() => onDelete(goal.id)}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${goal.goal_name}`}
            className="min-h-[44px] flex-row items-center gap-1.5 px-3 active:opacity-70"
          >
            <Trash2 size={14} color={theme.mutedForeground} />
            <AppText className="text-sm text-muted-foreground">Delete</AppText>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onEdit(goal)}
      onLongPress={() => onDelete(goal.id)}
      accessibilityRole="button"
      accessibilityLabel={`${goal.goal_name}, ${progressPct.toFixed(0)} percent. Tap to edit, hold to delete.`}
      className="flex-1 gap-3 rounded-2xl border bg-card p-4 active:opacity-80"
      style={{ borderColor: theme.border }}
    >
      <View className="flex-row items-center justify-between gap-2">
        {iconTile}
        <StatusBadge tone={tone}>{status}</StatusBadge>
      </View>
      <View className="gap-0.5">
        <AppText className="text-base font-semibold text-foreground" numberOfLines={1}>
          {goal.goal_name}
        </AppText>
        <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1}>
          {formatCompactCurrency(goal.saved_amount)} / {formatCompactCurrency(goal.target_amount)}
        </AppText>
      </View>
      <ProgressBar value={progressPct} color={color} />
      <AppText className="text-xs" style={{ color, fontVariant: ["tabular-nums"] }}>
        {progressPct.toFixed(0)}% · {formatTargetMonth(goal.target_date)}
      </AppText>
    </Pressable>
  );
}

export const GoalCard = memo(GoalCardComponent);
