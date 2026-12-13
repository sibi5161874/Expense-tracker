import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { cashbookSchema, type CashbookInput } from "@repo/shared/schemas";
import type { Account } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { NumberField } from "@/components/common/NumberField";
import { PickerField } from "@/components/common/PickerField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { QuickAddParseHints, type QuickAddParseHintsProps } from "@/components/common/QuickAddParseHints";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme } from "@/theme/ThemeProvider";

interface AddCashbookSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The caller closes the sheet after a successful save; a rejection keeps it open with the reason. */
  onSubmit: (data: CashbookInput) => unknown;
  accounts: Account[];
  editing?: CashbookInput;
  initialValues?: Partial<CashbookInput>;
  parseHints?: QuickAddParseHintsProps;
  /** Existing people, offered as one-tap suggestions for the name field. */
  people?: string[];
  onDelete?: () => void;
}

const FLOW_OPTIONS = [
  { label: "I gave", value: "Gave" },
  { label: "I received", value: "Received" },
];

const MAX_SUGGESTIONS = 6;

/** "+7 days" style offsets for the due date, counted from the entry date. */
function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Mobile equivalent of web's CashbookForm, on the Stitch bottom sheet. */
export function AddCashbookSheet({
  visible,
  onClose,
  onSubmit,
  accounts,
  editing,
  initialValues,
  parseHints,
  people = [],
  onDelete,
}: AddCashbookSheetProps) {
  const { theme } = useTheme();
  const [saveError, setSaveError] = useState<string | null>(null);
  const today = isoDaysAgo(0);
  const yesterday = isoDaysAgo(1);
  const form = useForm<CashbookInput>({
    resolver: zodResolver(cashbookSchema),
    defaultValues: editing ?? {
      flow: initialValues?.flow ?? "Gave",
      amount: initialValues?.amount,
      counterparty: initialValues?.counterparty ?? "",
      notes: initialValues?.notes,
      date: initialValues?.date ?? today,
      due_date: initialValues?.due_date ?? null,
    },
  });
  const flow = form.watch("flow");
  const date = form.watch("date");
  const dueDate = form.watch("due_date");
  const counterparty = form.watch("counterparty") ?? "";
  const accountOptions = accounts.map((a) => ({ label: a.name, value: a.id }));
  const query = counterparty.trim().toLowerCase();
  const suggestions = people
    .filter((name) => name.toLowerCase() !== query && (query.length === 0 || name.toLowerCase().includes(query)))
    .slice(0, MAX_SUGGESTIONS);

  async function handleSubmit(data: CashbookInput) {
    setSaveError(null);
    try {
      await onSubmit({ ...data, counterparty: data.counterparty.trim(), due_date: data.flow === "Gave" ? data.due_date || null : null });
      form.reset();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setSaveError(`Could not save this entry: ${reason}`);
    }
  }

  const title = editing ? "Edit entry" : "Add entry";

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
          <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
            {title}
          </AppText>
          {editing && onDelete ? (
            <IconButton onPress={onDelete} accessibilityLabel="Delete this entry" icon={<Trash2 size={20} color={theme.destructive} />} />
          ) : (
            <View className="size-11" />
          )}
        </View>

        {parseHints ? <QuickAddParseHints {...parseHints} /> : null}

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, gap: 18 }} style={{ maxHeight: 580 }}>
          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}

          <SegmentedControl options={FLOW_OPTIONS} value={flow} onChange={(v) => form.setValue("flow", v as CashbookInput["flow"])} />

          <View className="gap-2">
            <Controller
              control={form.control}
              name="counterparty"
              render={({ field, fieldState }) => (
                <TextField
                  label={flow === "Gave" ? "Given to" : "Received from"}
                  value={field.value ?? ""}
                  onChangeText={field.onChange}
                  placeholder="Name"
                  autoCapitalize="words"
                  error={fieldState.error?.message}
                />
              )}
            />
            {suggestions.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                {suggestions.map((name) => (
                  <Chip key={name} label={name} selected={false} onPress={() => form.setValue("counterparty", name, { shouldValidate: true })} />
                ))}
              </ScrollView>
            ) : null}
          </View>

          <Controller
            control={form.control}
            name="amount"
            render={({ field, fieldState }) => (
              <NumberField label="Amount (₹)" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
            )}
          />

          <View className="gap-2">
            <Controller
              control={form.control}
              name="date"
              render={({ field, fieldState }) => (
                <TextField label="Date" mono value={field.value ?? ""} onChangeText={field.onChange} placeholder="YYYY-MM-DD" autoCapitalize="none" error={fieldState.error?.message} />
              )}
            />
            <View className="flex-row gap-2">
              <Chip label="Today" selected={date === today} onPress={() => form.setValue("date", today, { shouldValidate: true })} />
              <Chip label="Yesterday" selected={date === yesterday} onPress={() => form.setValue("date", yesterday, { shouldValidate: true })} />
            </View>
          </View>

          {flow === "Gave" ? (
            <View className="gap-2">
              <Controller
                control={form.control}
                name="due_date"
                render={({ field }) => (
                  <TextField
                    label="Due back by (optional)"
                    mono
                    value={field.value ?? ""}
                    onChangeText={(text) => field.onChange(text.length > 0 ? text : null)}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    helperText="Past this date with money still owed, the person is marked overdue."
                  />
                )}
              />
              <View className="flex-row gap-2">
                {[7, 30].map((days) => {
                  const iso = addDaysIso(date || today, days);
                  return <Chip key={days} label={`In ${days} days`} selected={dueDate === iso} onPress={() => form.setValue("due_date", iso)} />;
                })}
              </View>
            </View>
          ) : null}

          {accountOptions.length > 0 ? (
            <Controller
              control={form.control}
              name="account_used_id"
              render={({ field }) => (
                <PickerField label="Account used (optional)" value={field.value ?? undefined} options={accountOptions} onChange={field.onChange} />
              )}
            />
          ) : null}

          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <TextField label="Notes (optional)" value={field.value ?? ""} onChangeText={field.onChange} placeholder="What it was for" multiline />
            )}
          />
        </ScrollView>

        <View className="border-t border-outline-variant px-5 pb-2 pt-4">
          <Button size="lg" className="w-full" onPress={form.handleSubmit(handleSubmit)} loading={form.formState.isSubmitting} disabled={form.formState.isSubmitting}>
            {editing ? "Save changes" : "Save entry"}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}
