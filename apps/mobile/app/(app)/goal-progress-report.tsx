import { useMemo } from "react";
import { router } from "expo-router";
import { calculateGoalStatus, calculateProgressPct, type GoalStatus } from "@repo/shared/logic";
import { useGoals } from "@/hooks/useGoals";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, type Tone } from "@/components/reports/ReportKit";
import { formatPct } from "@/lib/cashflowReports";
import { formatTargetMonth, goalStatusLabel, orderGoals } from "@/lib/goalView";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const STATUS_TONE: Record<GoalStatus, Tone> = { Achieved: "positive", "On Track": "default", Behind: "warning", Overdue: "negative" };

function barColor(status: GoalStatus, theme: ResolvedTheme): string {
  const colors: Record<GoalStatus, string> = { Achieved: theme.success, "On Track": theme.primary, Behind: theme.warning, Overdue: theme.destructive };
  return colors[status];
}

export default function GoalProgressReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { data, isLoading, error, refetch } = useGoals();
  const goals = useMemo(
    () =>
      orderGoals(data ?? []).map((g) => ({
        ...g,
        progress: calculateProgressPct(g.saved_amount, g.target_amount),
        status: calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date),
      })),
    [data]
  );
  const target = goals.reduce((sum, g) => sum + g.target_amount, 0);
  const saved = goals.reduce((sum, g) => sum + Math.min(g.saved_amount, g.target_amount), 0);
  const achieved = goals.filter((g) => g.status === "Achieved").length;
  const needsAttention = goals.filter((g) => g.status === "Behind" || g.status === "Overdue").length;

  const sheets = useMemo(
    () => [
      {
        name: "Goal progress",
        headers: ["Goal", "Target (INR)", "Saved (INR)", "Progress", "Target date", "Status"],
        rows: goals.map((g) => ({
          Goal: g.goal_name,
          "Target (INR)": g.target_amount,
          "Saved (INR)": g.saved_amount,
          Progress: formatPct(g.progress * 100, 0),
          "Target date": g.target_date,
          Status: goalStatusLabel(g.status),
        })),
      },
    ],
    [goals]
  );

  return (
    <ReportScaffold
      title="Goal progress"
      scope="Saved against target for every goal, most pressing first."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={goals.length === 0}
      emptyTitle="No goals yet"
      emptyDescription="Set a goal with a target and date to track how far along you are."
      emptyAction={{ label: "Add a goal", onPress: () => router.push("/goals") }}
    >
      <ReportHero
        eyebrow={`${goals.length} ${goals.length === 1 ? "goal" : "goals"}`}
        value={`${formatPct(target > 0 ? (saved / target) * 100 : 0, 0)} funded`}
        caption={`${money(saved)} saved of ${money(target)}`}
        stats={[
          { label: "Achieved", value: String(achieved), tone: achieved > 0 ? "positive" : "default" },
          { label: "Need attention", value: String(needsAttention), tone: needsAttention > 0 ? "negative" : "default" },
          { label: "Still to save", value: money(Math.max(0, target - saved), true) },
        ]}
      />
      <ReportList
        rows={goals.map((g) => ({
          key: g.id,
          label: g.goal_name,
          detail: `${goalStatusLabel(g.status)} · ${money(g.saved_amount)} of ${money(g.target_amount)} · ${formatTargetMonth(g.target_date)}`,
          value: formatPct(g.progress * 100, 0),
          valueTone: STATUS_TONE[g.status],
          progress: g.progress,
          progressColor: barColor(g.status, theme),
          onPress: () => router.push("/goals"),
        }))}
      />
    </ReportScaffold>
  );
}
