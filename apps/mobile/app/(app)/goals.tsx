import { useState } from "react";
import { View, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Target } from "lucide-react-native";
import { useGoals } from "@/hooks/useGoals";
import type { Goal } from "@repo/shared/types";
import type { GoalInput } from "@repo/shared/schemas";

import { AppText } from "@/components/common/AppText";
import { AppHeader } from "@/components/common/AppHeader";
import { Button } from "@/components/common/Button";
import { Dialog } from "@/components/common/Dialog";
import { GoalCard } from "@/components/goals/GoalCard";
import { AddGoalSheet } from "@/components/goals/AddGoalSheet";
import { useTheme } from "@/theme/ThemeProvider";

export default function GoalsScreen() {
  const { theme } = useTheme();
  const [showAdd, setShowAdd] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalInput | undefined>(undefined);

  const { data: goals, isLoading, error, createGoal, updateGoal, deleteGoal } = useGoals();

  const goalList = goals ?? [];

  const handleEdit = (goal: Goal) => {
    setEditingGoal({
      goal_name: goal.goal_name,
      category: goal.category,
      target_amount: goal.target_amount,
      saved_amount: goal.saved_amount,
      target_date: goal.target_date,
      priority: goal.priority,
    });
    setShowAdd(true);
  };

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const featured = goalList[0];
  const others = goalList.slice(1);
  const rows: Goal[][] = [];
  for (let i = 0; i < others.length; i += 2) rows.push(others.slice(i, i + 2));

  const openNewGoal = () => {
    setEditingGoal(undefined);
    setShowAdd(true);
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Goals</AppText>
          <Button size="sm" variant="primary" className="rounded-full" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={openNewGoal}>
            New goal
          </Button>
        </View>

        {isLoading && (
          <View className="items-center py-4">
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        )}

        {error && (
          <View className="rounded-2xl border p-4" style={{ backgroundColor: theme.destructiveSubtle, borderColor: theme.destructive }}>
            <AppText className="text-xs text-destructive">{error.message}</AppText>
          </View>
        )}

        {goalList.length === 0 && !isLoading ? (
          <View className="items-center justify-center gap-3 p-8">
            <View className="size-12 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primaryContainer }}>
              <Target size={22} color={theme.primary} />
            </View>
            <AppText className="text-base font-semibold text-foreground">No goals yet</AppText>
            <AppText className="text-center text-sm text-muted-foreground">
              Set a target for an emergency fund, a trip, or a big purchase.
            </AppText>
            <Button variant="primary" className="rounded-full" onPress={openNewGoal}>
              Create goal
            </Button>
          </View>
        ) : (
          <>
            {featured && (
              <GoalCard goal={featured} variant="featured" onEdit={handleEdit} onDelete={setDeleteTargetId} />
            )}
            {rows.length > 0 && (
              <View className="gap-3">
                <AppText className="px-1 text-lg font-semibold text-foreground">Other goals</AppText>
                {rows.map((row) => (
                  <View key={row[0].id} className="flex-row gap-3">
                    {row.map((g) => (
                      <GoalCard key={g.id} goal={g} variant="tile" onEdit={handleEdit} onDelete={setDeleteTargetId} />
                    ))}
                    {row.length === 1 && <View className="flex-1" />}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <Dialog
        visible={!!deleteTargetId}
        title="Delete this goal?"
        description="The goal and its saved progress are removed. You cannot undo this."
        confirmLabel="Delete goal"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (deleteTargetId) deleteGoal(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />

      {/* Add / Edit Goal Bottom Sheet */}
      <AddGoalSheet
        visible={showAdd}
        onClose={() => {
          setShowAdd(false);
          setEditingGoal(undefined);
        }}
        editing={editingGoal}
        onSubmit={async (data) => {
          await createGoal(data);
          setShowAdd(false);
          setEditingGoal(undefined);
        }}
      />
    </SafeAreaView>
  );
}
