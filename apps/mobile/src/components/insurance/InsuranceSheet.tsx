import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insurancePolicySchema, type InsurancePolicyInput } from "@repo/shared/schemas";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { NumberField } from "@/components/common/NumberField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { ConfigSheetFrame, saveErrorText } from "@/components/config/ConfigSheetFrame";
import { addMonthsIso, isoDaysAgo } from "@/lib/transactionSheet";

interface InsuranceSheetProps {
  visible: boolean;
  editing?: InsurancePolicyInput;
  onClose: () => void;
  onSubmit: (data: InsurancePolicyInput) => Promise<unknown>;
  onDelete?: () => void;
}

const TYPE_OPTIONS = [
  { value: "Term", label: "Term" },
  { value: "Health", label: "Health" },
  { value: "Motor", label: "Motor" },
  { value: "Other", label: "Other" },
];

const DUE_SHORTCUTS = [
  { label: "In 1 month", months: 1 },
  { label: "In 6 months", months: 6 },
  { label: "In 1 year", months: 12 },
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function InsuranceSheet({ visible, editing, onClose, onSubmit, onDelete }: InsuranceSheetProps) {
  const [error, setError] = useState<string | null>(null);
  const today = isoDaysAgo(0);
  const form = useForm<InsurancePolicyInput>({
    resolver: zodResolver(insurancePolicySchema),
    defaultValues: editing ?? { policy_type: "Term", insurer: "", policy_number: "", premium_due_date: addMonthsIso(today, 12), nominee: "" },
  });
  const due = form.watch("premium_due_date");

  async function save(data: InsurancePolicyInput) {
    setError(null);
    if (!ISO_DATE.test(data.premium_due_date)) {
      form.setError("premium_due_date", { message: "Use the format YYYY-MM-DD." });
      return;
    }
    try {
      await onSubmit({ ...data, insurer: data.insurer.trim(), policy_number: data.policy_number.trim(), nominee: data.nominee?.trim() || undefined });
      onClose();
    } catch (err) {
      setError(saveErrorText("policy", err));
    }
  }

  return (
    <ConfigSheetFrame
      visible={visible}
      title={editing ? "Edit policy" : "New policy"}
      saveLabel={editing ? "Save policy" : "Add policy"}
      saving={form.formState.isSubmitting}
      error={error}
      onClose={onClose}
      onSave={form.handleSubmit(save)}
      onDelete={onDelete}
      deleteLabel="Delete this policy"
    >
      <Controller
        control={form.control}
        name="policy_type"
        render={({ field }) => (
          <View className="gap-2">
            <AppText variant="labelLg">Type</AppText>
            <SegmentedControl options={TYPE_OPTIONS} value={field.value} onChange={(v) => field.onChange(v as InsurancePolicyInput["policy_type"])} />
          </View>
        )}
      />
      <Controller
        control={form.control}
        name="insurer"
        render={({ field, fieldState }) => <TextField label="Insurer" value={field.value} onChangeText={field.onChange} placeholder="HDFC Life" error={fieldState.error?.message} />}
      />
      <Controller
        control={form.control}
        name="policy_number"
        render={({ field, fieldState }) => (
          <TextField label="Policy number" value={field.value} onChangeText={field.onChange} autoCapitalize="characters" placeholder="P0012345678" error={fieldState.error?.message} />
        )}
      />
      <Controller
        control={form.control}
        name="coverage_amount"
        render={({ field, fieldState }) => <NumberField label="Cover (₹)" value={field.value} onChange={field.onChange} placeholder="10000000" error={fieldState.error ? "Enter the sum assured." : undefined} />}
      />
      <Controller
        control={form.control}
        name="premium_amount"
        render={({ field, fieldState }) => <NumberField label="Premium (₹)" value={field.value} onChange={field.onChange} placeholder="18000" error={fieldState.error ? "Enter the premium amount." : undefined} />}
      />
      <View className="gap-2">
        <Controller
          control={form.control}
          name="premium_due_date"
          render={({ field, fieldState }) => (
            <TextField label="Next premium due" value={field.value} onChangeText={field.onChange} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" error={fieldState.error?.message} />
          )}
        />
        <View className="flex-row flex-wrap gap-2">
          {DUE_SHORTCUTS.map((s) => {
            const iso = addMonthsIso(today, s.months);
            return <Chip key={s.label} label={s.label} selected={due === iso} onPress={() => form.setValue("premium_due_date", iso, { shouldValidate: true })} />;
          })}
        </View>
      </View>
      <Controller
        control={form.control}
        name="nominee"
        render={({ field }) => <TextField label="Nominee (optional)" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Name of nominee" />}
      />
    </ConfigSheetFrame>
  );
}
