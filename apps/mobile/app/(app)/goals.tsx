import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react-native";
import type { Goal } from "@repo/shared/types";
import { canAddGoal } from "@repo/shared/logic";
import { useGoals } from "@/hooks/useGoals";
import { useEntitlements } from "@/hooks/useEntitlements";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { Skeleton } from "@/components/common/Skeleton";
import { GoalCard } from "@/components/goals/GoalCard";
import { AddGoalSheet } from "@/components/goals/AddGoalSheet";
import { orderGoals } from "@/lib/goalView";
import { useTheme } from "@/theme/ThemeProvider";

type SheetState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; goal: Goal };

function GoalsSkeleton() {
  return (
    <View className="gap-4" accessibilityLabel="Loading goals">
      <Skeleton className="h-56 w-full rounded-card" />
      <View className="flex-row gap-3">
        <Skeleton className="h-40 flex-1 rounded-card" />
        <Skeleton className="h-40 flex-1 rounded-card" />
      </View>
    </View>
  );
}

export default function GoalsScreen() {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { tier } = useEntitlements();
  const { data: goals, isLoading, error, createGoal, updateGoal, deleteGoal } = useGoals();
  const [sheet, setSheet] = useState<SheetState>({ mode: "closed" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const ordered = useMemo(() => orderGoals(goals ?? []), [goals]);
  const featured = ordered[0];
  const others = ordered.slice(1);
  const pairs: Goal[][] = [];
  for (let i = 0; i < others.length; i += 2) pairs.push(others.slice(i, i + 2));

  const openNewGoal = () => {
    if (!canAddGoal(ordered.length, tier)) {
      router.push("/billing");
      return;
    }
    setSheet({ mode: "create" });
  };

  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh } = usePullToRefresh(() => queryClient.invalidateQueries({ queryKey: ["goals"] }));

  const editingGoal = sheet.mode === "edit" ? sheet.goal : null;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title="Goals"
        actions={
          <Button size="sm" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={openNewGoal}>
            New goal
          </Button>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {error ? <InlineAlert tone="error">{`Could not load your goals: ${error.message}. Pull down to retry.`}</InlineAlert> : null}
        {isLoading ? <GoalsSkeleton /> : null}

        {!isLoading && !error && ordered.length === 0 ? <EmptyState illustration="goals" primaryAction={{ onPress: openNewGoal }} /> : null}

        {featured ? <GoalCard goal={featured} variant="featured" onPress={(goal) => setSheet({ mode: "edit", goal })} /> : null}

        {pairs.length > 0 ? (
          <View className="gap-3">
            <AppText variant="titleLg" className="px-1" accessibilityRole="header">Other goals</AppText>
            {pairs.map((pair) => (
              <View key={pair[0]!.id} className="flex-row gap-3">
                {pair.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} onPress={(g) => setSheet({ mode: "edit", goal: g })} />
                ))}
                {pair.length === 1 ? <View className="flex-1" /> : null}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <AddGoalSheet
        key={editingGoal?.id ?? sheet.mode}
        visible={sheet.mode !== "closed"}
        onClose={() => setSheet({ mode: "closed" })}
        editing={
          editingGoal
            ? {
                goal_name: editingGoal.goal_name,
                category: editingGoal.category,
                target_amount: editingGoal.target_amount,
                saved_amount: editingGoal.saved_amount,
                target_date: editingGoal.target_date,
                priority: editingGoal.priority,
                icon: editingGoal.icon,
              }
            : undefined
        }
        onSubmit={async (data) => {
          if (editingGoal) {
            await updateGoal({ id: editingGoal.id, data });
            showToast("Goal updated");
          } else {
            await createGoal(data);
            showToast("Goal created");
          }
        }}
        onDelete={editingGoal ? () => setConfirmDeleteId(editingGoal.id) : undefined}
      />

      <Dialog
        visible={confirmDeleteId !== null}
        title="Delete this goal?"
        description="The goal and its saved progress are removed. This cannot be undone."
        confirmLabel="Delete goal"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (confirmDeleteId) deleteGoal(confirmDeleteId);
          setConfirmDeleteId(null);
          setSheet({ mode: "closed" });
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </SafeAreaView>
  );
}
