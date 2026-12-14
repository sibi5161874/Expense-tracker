import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { categorySchema, type CategoryInput } from "@repo/shared/schemas";
import { AppText } from "@/components/common/AppText";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { ConfigSheetFrame, saveErrorText } from "@/components/config/ConfigSheetFrame";

interface CategorySheetProps {
  visible: boolean;
  editing?: CategoryInput;
  defaultType: CategoryInput["type"];
  onClose: () => void;
  onSubmit: (data: CategoryInput) => Promise<unknown>;
  onDelete?: () => void;
}

const TYPE_OPTIONS = [
  { value: "Expense", label: "Expense" },
  { value: "Income", label: "Income" },
  { value: "Transfer", label: "Transfer" },
];

export function CategorySheet({ visible, editing, defaultType, onClose, onSubmit, onDelete }: CategorySheetProps) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<CategoryInput>({ resolver: zodResolver(categorySchema), defaultValues: editing ?? { name: "", type: defaultType } });

  async function save(data: CategoryInput) {
    setError(null);
    try {
      await onSubmit({ ...data, name: data.name.trim() });
      onClose();
    } catch (err) {
      setError(saveErrorText("category", err));
    }
  }

  return (
    <ConfigSheetFrame
      visible={visible}
      title={editing ? "Edit category" : "New category"}
      saveLabel={editing ? "Save category" : "Add category"}
      saving={form.formState.isSubmitting}
      error={error}
      onClose={onClose}
      onSave={form.handleSubmit(save)}
      onDelete={onDelete}
      deleteLabel="Delete this category"
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField label="Category name" value={field.value} onChangeText={field.onChange} placeholder="Groceries" error={fieldState.error?.message} />
        )}
      />
      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <View className="gap-2">
            <AppText variant="labelLg">Used for</AppText>
            <SegmentedControl options={TYPE_OPTIONS} value={field.value} onChange={(v) => field.onChange(v as CategoryInput["type"])} />
          </View>
        )}
      />
    </ConfigSheetFrame>
  );
}
