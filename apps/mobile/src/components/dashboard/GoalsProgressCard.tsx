import { Pressable, View } from "react-native";
import { Target } from "lucide-react-native";
import { calculateProgressPct } from "@repo/shared/logic";
import { formatCompactCurrency } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { ProgressBar } from "@/components/common/ProgressBar";
import { useTheme } from "@/theme/ThemeProvider";
import type { Goal } from "@repo/shared/types";

interface GoalsProgressCardProps {
  goals: Goal[];
  onPressGoal?: () => void;
}

/** Two goals side by side as compact tiles. */
export function GoalsProgressCard({ goals, onPressGoal }: GoalsProgressCardProps) {
  const { theme } = useTheme();

  if (goals.length === 0) {
    return (
      <View className="rounded-2xl border bg-card p-4" style={{ borderColor: theme.border }}>
        <AppText className="text-sm text-muted-foreground">
          No goals yet. Add one from More, then Financial goals.
        </AppText>
      </View>
    );
  }

  return (
    <View className="flex-row gap-3">
      {goals.slice(0, 2).map((goal) => {
        const progress = Math.min(calculateProgressPct(goal.saved_amount, goal.target_amount) * 100, 100);
        return (
          <Pressable
            key={goal.id}
            onPress={onPressGoal}
            accessibilityRole="button"
            accessibilityLabel={`${goal.goal_name}, ${progress.toFixed(0)} percent`}
            className="flex-1 gap-3 rounded-2xl border bg-card p-4 active:opacity-80"
            style={{ borderColor: theme.border }}
          >
            <View className="flex-row items-center justify-between">
              <View
                className="size-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: theme.primaryContainer }}
              >
                <Target size={17} color={theme.primary} />
              </View>
              <AppText
                style={{ fontSize: 13, fontWeight: "600", color: theme.primary, fontVariant: ["tabular-nums"] }}
              >
                {progress.toFixed(0)}%
              </AppText>
            </View>
            <View className="gap-0.5">
              <AppText className="text-sm font-semibold" numberOfLines={1}>
                {goal.goal_name}
              </AppText>
              <AppText
                className="text-xs text-muted-foreground"
                style={{ fontVariant: ["tabular-nums"] }}
                numberOfLines={1}
              >
                {formatCompactCurrency(goal.saved_amount)} / {formatCompactCurrency(goal.target_amount)}
              </AppText>
            </View>
            <ProgressBar value={progress} />
          </Pressable>
        );
      })}
    </View>
  );
}
