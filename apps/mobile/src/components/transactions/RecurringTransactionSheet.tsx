import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { recurringTransactionSchema, type RecurringTransactionInput } from "@repo/shared/schemas";
import type { Account, Category } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { NumberField } from "@/components/common/NumberField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { SettingsRow } from "@/components/common/SettingsRow";
import { Switch } from "@/components/common/Switch";
import { TextField } from "@/components/common/TextField";
import { ConfigSheetFrame, saveErrorText } from "@/components/config/ConfigSheetFrame";
import { addMonthsIso, isoDaysAgo } from "@/lib/transactionSheet";

interface RecurringTransactionSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: RecurringTransactionInput) => Promise<unknown>;
  accounts: Account[];
  categories: Category[];
  editing?: RecurringTransactionInput;
  onDelete?: () => void;
}

const TYPE_OPTIONS = [
  { value: "Expense", label: "Expense" },
  { value: "Income", label: "Income" },
  { value: "Transfer", label: "Transfer" },
];

const FREQUENCIES: Array<RecurringTransactionInput["frequency"]> = ["Weekly", "Monthly", "Quarterly", "Yearly"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function RecurringTransactionSheet({ visible, onClose, onSubmit, accounts, categories, editing, onDelete }: RecurringTransactionSheetProps) {
  const [error, setError] = useState<string | null>(null);
  const today = isoDaysAgo(0);
  const form = useForm<RecurringTransactionInput>({
    resolver: zodResolver(recurringTransactionSchema),
    defaultValues: editing ?? { type: "Expense", frequency: "Monthly", next_run_date: addMonthsIso(today, 1), from_account_id: accounts[0]?.id, is_active: true, category_id: null, to_account_id: null },
  });
  const type = form.watch("type");
  const frequency = form.watch("frequency");
  const from = form.watch("from_account_id");
  const to = form.watch("to_account_id");
  const categoryId = form.watch("category_id");
  const categoryOptions = categories.filter((c) => c.type === type);

  async function save(data: RecurringTransactionInput) {
    setError(null);
    if (!ISO_DATE.test(data.next_run_date)) {
      form.setError("next_run_date", { message: "Use the format YYYY-MM-DD." });
      return;
    }
    if (data.type === "Transfer" && (!data.to_account_id || data.to_account_id === data.from_account_id)) {
      setError("Pick a different account to transfer into.");
      return;
    }
    try {
      await onSubmit({
        ...data,
        category_id: data.type === "Transfer" ? null : (data.category_id ?? null),
        to_account_id: data.type === "Transfer" ? data.to_account_id : null,
        notes: data.notes?.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(saveErrorText("recurring entry", err));
    }
  }

  return (
    <ConfigSheetFrame
      visible={visible}
      title={editing ? "Edit recurring" : "New recurring"}
      saveLabel={editing ? "Save changes" : "Add recurring"}
      saving={form.formState.isSubmitting}
      error={error}
      onClose={onClose}
      onSave={form.handleSubmit(save)}
      onDelete={onDelete}
      deleteLabel="Delete this recurring entry"
    >
      <SegmentedControl
        options={TYPE_OPTIONS}
        value={type}
        onChange={(v) => {
          form.setValue("type", v as RecurringTransactionInput["type"]);
          form.setValue("category_id", null);
        }}
      />
      <Controller
        control={form.control}
        name="notes"
        render={({ field }) => <TextField label="Name" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Rent, Netflix, salary" />}
      />
      <Controller
        control={form.control}
        name="amount"
        render={({ field, fieldState }) => <NumberField label="Amount (₹)" value={field.value} onChange={field.onChange} error={fieldState.error ? "Enter an amount above 0." : undefined} />}
      />
      <View className="gap-2">
        <AppText variant="labelLg">Repeats</AppText>
        <View className="flex-row flex-wrap gap-2">
          {FREQUENCIES.map((f) => (
            <Chip key={f} label={f} selected={frequency === f} onPress={() => form.setValue("frequency", f)} />
          ))}
        </View>
      </View>
      <Controller
        control={form.control}
        name="next_run_date"
        render={({ field, fieldState }) => (
          <TextField
            label="Next on"
            value={field.value}
            onChangeText={field.onChange}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            error={fieldState.error?.message}
            helperText="Logged automatically on this date, then every period after it."
          />
        )}
      />
      <View className="gap-2">
        <AppText variant="labelLg">{type === "Transfer" ? "From account" : "Account"}</AppText>
        <View className="flex-row flex-wrap gap-2">
          {accounts.map((a) => (
            <Chip key={a.id} label={a.name} selected={from === a.id} onPress={() => form.setValue("from_account_id", a.id, { shouldValidate: true })} />
          ))}
        </View>
        {form.formState.errors.from_account_id ? (
          <AppText variant="bodyMd" className="text-destructive">
            Pick an account.
          </AppText>
        ) : null}
      </View>
      {type === "Transfer" ? (
        <View className="gap-2">
          <AppText variant="labelLg">To account</AppText>
          <View className="flex-row flex-wrap gap-2">
            {accounts
              .filter((a) => a.id !== from)
              .map((a) => (
                <Chip key={a.id} label={a.name} selected={to === a.id} onPress={() => form.setValue("to_account_id", a.id)} />
              ))}
          </View>
        </View>
      ) : (
        <View className="gap-2">
          <AppText variant="labelLg">Category</AppText>
          <View className="flex-row flex-wrap gap-2">
            <Chip label="None" selected={!categoryId} onPress={() => form.setValue("category_id", null)} />
            {categoryOptions.map((c) => (
              <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => form.setValue("category_id", c.id)} />
            ))}
          </View>
        </View>
      )}
      <Controller
        control={form.control}
        name="is_active"
        render={({ field }) => (
          <View className="overflow-hidden rounded-nested border border-outline-variant">
            <SettingsRow label="Active" description="Paused entries are kept but not logged" trailing={<Switch value={field.value ?? true} onValueChange={field.onChange} />} />
          </View>
        )}
      />
    </ConfigSheetFrame>
  );
}
