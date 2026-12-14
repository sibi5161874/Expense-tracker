import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { budgetLimitSchema, type BudgetLimitInput } from "@repo/shared/schemas";
import type { Category } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { NumberField } from "@/components/common/NumberField";
import { ConfigSheetFrame, saveErrorText } from "@/components/config/ConfigSheetFrame";

interface AddBudgetLimitSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: BudgetLimitInput) => Promise<unknown>;
  categories: Category[];
  /** Categories that already have a limit; hidden when adding so one category can't get two limits. */
  takenCategoryIds?: string[];
  editing?: BudgetLimitInput;
  onDelete?: () => void;
}

export function AddBudgetLimitSheet({ visible, onClose, onSubmit, categories, takenCategoryIds = [], editing, onDelete }: AddBudgetLimitSheetProps) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<BudgetLimitInput>({ resolver: zodResolver(budgetLimitSchema), defaultValues: editing ?? { monthly_limit: undefined } });
  const selected = form.watch("category_id");
  const options = categories.filter((c) => c.type === "Expense" && (c.id === editing?.category_id || !takenCategoryIds.includes(c.id)));

  async function save(data: BudgetLimitInput) {
    setError(null);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      setError(saveErrorText("budget limit", err));
    }
  }

  return (
    <ConfigSheetFrame
      visible={visible}
      title={editing ? "Edit budget limit" : "New budget limit"}
      saveLabel={editing ? "Save limit" : "Set limit"}
      saving={form.formState.isSubmitting}
      error={error}
      onClose={onClose}
      onSave={form.handleSubmit(save)}
      onDelete={onDelete}
      deleteLabel="Remove this budget limit"
    >
      <View className="gap-2">
        <AppText variant="labelLg">Expense category</AppText>
        {options.length === 0 ? (
          <AppText variant="bodyMd" className="text-on-surface-variant">
            Every expense category already has a limit. Add a new expense category first.
          </AppText>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {options.map((c) => (
              <Chip key={c.id} label={c.name} selected={selected === c.id} onPress={() => form.setValue("category_id", c.id, { shouldValidate: true })} />
            ))}
          </View>
        )}
        {form.formState.errors.category_id ? (
          <AppText variant="bodyMd" className="text-destructive">
            Pick a category.
          </AppText>
        ) : null}
      </View>
      <Controller
        control={form.control}
        name="monthly_limit"
        render={({ field, fieldState }) => (
          <NumberField label="Monthly limit (₹)" value={field.value} onChange={field.onChange} placeholder="8000" error={fieldState.error ? "Enter a limit of ₹0 or more." : undefined} />
        )}
      />
    </ConfigSheetFrame>
  );
}
