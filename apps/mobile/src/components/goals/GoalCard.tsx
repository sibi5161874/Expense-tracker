import { memo } from "react";
import { Pressable, View } from "react-native";
import { Car, GraduationCap, HeartPulse, Home, Laptop, Plane, Shield, Sprout, Gem, Target, type LucideIcon } from "lucide-react-native";
import type { Goal } from "@repo/shared/types";
import { calculateGoalStatus, calculateProgressPct, calculateSipNeededPerMonth } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { ProgressBar } from "@/components/common/ProgressBar";
import { GOAL_STATUS_TONE, formatTargetMonth, goalIconKey, goalStatusLabel, type GoalIconKey, type GoalTone } from "@/lib/goalView";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const GOAL_ICON: Record<GoalIconKey, LucideIcon> = {
  shield: Shield,
  plane: Plane,
  home: Home,
  graduation: GraduationCap,
  car: Car,
  health: HeartPulse,
  laptop: Laptop,
  sprout: Sprout,
  ring: Gem,
  target: Target,
};

interface ToneColors {
  fg: string;
  bg: string;
  bar: string;
}

function toneColors(tone: GoalTone, theme: ResolvedTheme): ToneColors {
  switch (tone) {
    case "warning":
      return { fg: theme.warning, bg: theme.warningSubtle, bar: theme.warning };
    case "destructive":
      return { fg: theme.destructive, bg: theme.destructiveSubtle, bar: theme.destructive };
    default:
      return { fg: theme.onPrimaryContainer, bg: theme.primaryContainer, bar: theme.primary };
  }
}

function StatusPill({ label, colors }: { label: string; colors: ToneColors }) {
  return (
    <View className="rounded-full px-3 py-1" style={{ backgroundColor: colors.bg }}>
      <AppText variant="labelMd" style={{ color: colors.fg }}>
        {label}
      </AppText>
    </View>
  );
}

interface GoalCardProps {
  goal: Goal;
  variant?: "featured" | "tile";
  onPress: (goal: Goal) => void;
}

function GoalCardComponent({ goal, variant = "tile", onPress }: GoalCardProps) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const progressPct = Math.min(100, calculateProgressPct(goal.saved_amount, goal.target_amount) * 100);
  const status = calculateGoalStatus(goal.saved_amount, goal.target_amount, goal.target_date);
  const colors = toneColors(GOAL_STATUS_TONE[status], theme);
  const Icon = GOAL_ICON[goalIconKey(goal.goal_name, goal.category)];
  const statusLabel = goalStatusLabel(status);
  const a11y = `${goal.goal_name}, ${statusLabel}, ${Math.round(progressPct)} percent of ${money(goal.target_amount)}. Edit`;

  if (variant === "featured") {
    const sip = status === "Achieved" ? 0 : calculateSipNeededPerMonth(goal.target_amount, goal.saved_amount, goal.target_date);
    return (
      <Pressable
        onPress={() => onPress(goal)}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5 active:bg-surface-container-low"
      >
        <View className="flex-row items-start gap-3">
          <View className="size-12 items-center justify-center rounded-nested" style={{ backgroundColor: colors.bg }}>
            <Icon size={22} color={colors.fg} />
          </View>
          <View className="flex-1 gap-0.5">
            <AppText variant="headlineMd" numberOfLines={2}>
              {goal.goal_name}
            </AppText>
            <AppText variant="monoSm" className="text-on-surface-variant">{`Target · ${formatTargetMonth(goal.target_date)}`}</AppText>
          </View>
          <StatusPill label={statusLabel} colors={colors} />
        </View>

        <View className="gap-3">
          <View className="flex-row items-baseline justify-between gap-2">
            <AmountText value={goal.saved_amount} colorBySign={false} variant="monoLg" className="text-on-surface" />
            <AppText variant="monoSm" className="text-on-surface-variant">
              {`of ${money(goal.target_amount)} (${Math.round(progressPct)}%)`}
            </AppText>
          </View>
          <ProgressBar value={progressPct} color={colors.bar} height={10} />
        </View>

        <View className="flex-row items-center justify-between border-t border-outline-variant" style={{ paddingTop: 16 }}>
          <AppText variant="bodyMd" className="text-on-surface-variant">
            {status === "Overdue" ? "Still to save" : "SIP needed"}
          </AppText>
          <AppText variant="monoMd" className="text-primary">
            {status === "Overdue" ? money(goal.target_amount - goal.saved_amount) : `${money(Math.round(sip))}/mo`}
          </AppText>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => onPress(goal)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className="flex-1 gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4 active:bg-surface-container-low"
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: colors.bg }}>
          <Icon size={18} color={colors.fg} />
        </View>
        <StatusPill label={statusLabel} colors={colors} />
      </View>
      <View className="gap-1">
        <AppText variant="titleMd" numberOfLines={1}>
          {goal.goal_name}
        </AppText>
        <AppText variant="monoSm" className="text-on-surface-variant" numberOfLines={1}>
          {`${money(goal.saved_amount, true)} / ${money(goal.target_amount, true)}`}
        </AppText>
      </View>
      <ProgressBar value={progressPct} color={colors.bar} height={8} />
      <AppText variant="monoSm" style={{ color: status === "Overdue" ? theme.destructive : theme.onSurfaceVariant }}>
        {`${Math.round(progressPct)}% · ${formatTargetMonth(goal.target_date)}`}
      </AppText>
    </Pressable>
  );
}

export const GoalCard = memo(GoalCardComponent);
