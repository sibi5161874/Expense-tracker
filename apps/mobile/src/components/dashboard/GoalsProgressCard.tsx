import { Pressable, View } from "react-native";
import { Target } from "lucide-react-native";
import { calculateProgressPct } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { useTheme } from "@/theme/ThemeProvider";
import type { Goal } from "@repo/shared/types";

interface GoalsProgressCardProps {
  goals: Goal[];
  onPressGoal: () => void;
}

/** Stitch goals preview: two tiles, emerald then plum, mono progress and amounts. */
export function GoalsProgressCard({ goals, onPressGoal }: GoalsProgressCardProps) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();

  if (goals.length === 0) {
    return <EmptyState illustration="goals" compact primaryAction={{ onPress: onPressGoal }} />;
  }

  const tones = [
    { fg: theme.primary, badgeFg: theme.onPrimaryContainer, badgeBg: theme.primaryContainer, text: "text-primary" },
    { fg: theme.secondary, badgeFg: theme.onSecondaryContainer, badgeBg: theme.secondaryContainer, text: "text-secondary" },
  ];

  return (
    <View className="flex-row gap-3">
      {goals.slice(0, 2).map((goal, index) => {
        const tone = tones[index % tones.length]!;
        const progress = Math.min(calculateProgressPct(goal.saved_amount, goal.target_amount) * 100, 100);
        return (
          <Pressable
            key={goal.id}
            onPress={onPressGoal}
            accessibilityRole="button"
            accessibilityLabel={`${goal.goal_name}, ${progress.toFixed(0)} percent saved`}
            className="flex-1 gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4 active:bg-surface-container-low"
          >
            <View className="flex-row items-center justify-between">
              <View className="size-8 items-center justify-center rounded-icon-badge" style={{ backgroundColor: tone.badgeBg }}>
                <Target size={17} color={tone.badgeFg} />
              </View>
              <AppText variant="monoSm" className={tone.text}>
                {progress.toFixed(0)}%
              </AppText>
            </View>
            <View className="gap-0.5">
              <AppText variant="labelLg" numberOfLines={1}>
                {goal.goal_name}
              </AppText>
              <AppText variant="monoSm" className="text-on-surface-variant" numberOfLines={1}>
                {money(goal.saved_amount, true)} / {money(goal.target_amount, true)}
              </AppText>
            </View>
            <ProgressBar value={progress} color={tone.fg} />
          </Pressable>
        );
      })}
      {goals.length === 1 ? <View className="flex-1" /> : null}
    </View>
  );
}
