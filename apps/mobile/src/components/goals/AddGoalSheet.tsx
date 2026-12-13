import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { goalSchema, type GoalInput } from "@repo/shared/schemas";
import { calculateInflatedFutureValue, DEFAULT_INFLATION_RATE } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { NumberField } from "@/components/common/NumberField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { GOAL_CATEGORIES } from "@/lib/goalView";
import { addMonthsIso, isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme } from "@/theme/ThemeProvider";

interface AddGoalSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: GoalInput) => Promise<unknown>;
  editing?: GoalInput;
  onDelete?: () => void;
}

const PRIORITY_OPTIONS = [
  { label: "High", value: "High" },
  { label: "Medium", value: "Medium" },
  { label: "Low", value: "Low" },
];

const DATE_SHORTCUTS = [
  { label: "In 6 months", months: 6 },
  { label: "In 1 year", months: 12 },
  { label: "In 3 years", months: 36 },
  { label: "In 5 years", months: 60 },
];

/** Mobile equivalent of web's GoalForm, on the Stitch bottom sheet. */
export function AddGoalSheet({ visible, onClose, onSubmit, editing, onDelete }: AddGoalSheetProps) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const [saveError, setSaveError] = useState<string | null>(null);
  const todayIso = isoDaysAgo(0);
  const form = useForm<GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: editing ?? { priority: "Medium", saved_amount: 0, category: "Emergency", target_date: addMonthsIso(todayIso, 12) },
  });
  const targetAmount = form.watch("target_amount");
  const targetDate = form.watch("target_date");
  const category = form.watch("category");
  const futureCost =
    typeof targetAmount === "number" && targetAmount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(targetDate ?? "")
      ? calculateInflatedFutureValue(targetAmount, targetDate)
      : null;

  async function handleSubmit(data: GoalInput) {
    setSaveError(null);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setSaveError(`Could not save this goal: ${reason}`);
    }
  }

  const title = editing ? "Edit goal" : "New goal";

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
          <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
            {title}
          </AppText>
          {editing && onDelete ? (
            <IconButton onPress={onDelete} accessibilityLabel="Delete this goal" icon={<Trash2 size={20} color={theme.destructive} />} />
          ) : (
            <View className="size-11" />
          )}
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, gap: 18 }} style={{ maxHeight: 580 }}>
          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}

          <Controller
            control={form.control}
            name="goal_name"
            render={({ field, fieldState }) => (
              <TextField label="Goal name" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Emergency fund" error={fieldState.error?.message} />
            )}
          />

          <View className="gap-2">
            <AppText variant="labelLg">Category</AppText>
            <View className="flex-row flex-wrap gap-2">
              {[...GOAL_CATEGORIES, ...(category && !GOAL_CATEGORIES.some((c) => c === category) ? [category] : [])].map((option) => (
                <Chip key={option} label={option} selected={category === option} onPress={() => form.setValue("category", option, { shouldValidate: true })} />
              ))}
            </View>
          </View>

          <Controller
            control={form.control}
            name="target_amount"
            render={({ field, fieldState }) => (
              <NumberField
                label="Target amount (₹, today's prices)"
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
                helperText={
                  futureCost !== null
                    ? `About ${money(futureCost)} by then at ${Math.round(DEFAULT_INFLATION_RATE * 100)}% yearly inflation.`
                    : undefined
                }
              />
            )}
          />

          <Controller
            control={form.control}
            name="saved_amount"
            render={({ field, fieldState }) => (
              <NumberField label="Saved so far (₹)" value={field.value} onChange={(v) => field.onChange(v ?? 0)} error={fieldState.error?.message} />
            )}
          />

          <View className="gap-2">
            <Controller
              control={form.control}
              name="target_date"
              render={({ field, fieldState }) => (
                <TextField
                  label="Target date"
                  mono
                  value={field.value ?? ""}
                  onChangeText={field.onChange}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  error={fieldState.error?.message}
                />
              )}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {DATE_SHORTCUTS.map((shortcut) => {
                const iso = addMonthsIso(todayIso, shortcut.months);
                return (
                  <Chip
                    key={shortcut.label}
                    label={shortcut.label}
                    selected={targetDate === iso}
                    onPress={() => form.setValue("target_date", iso, { shouldValidate: true })}
                  />
                );
              })}
            </ScrollView>
          </View>

          <View className="gap-2">
            <AppText variant="labelLg">Priority</AppText>
            <SegmentedControl
              size="sm"
              options={PRIORITY_OPTIONS}
              value={form.watch("priority")}
              onChange={(v) => form.setValue("priority", v as GoalInput["priority"])}
            />
          </View>
        </ScrollView>

        <View className="border-t border-outline-variant px-5 pb-2 pt-4">
          <Button size="lg" className="w-full" onPress={form.handleSubmit(handleSubmit)} loading={form.formState.isSubmitting} disabled={form.formState.isSubmitting}>
            {editing ? "Save changes" : "Create goal"}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}
