import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react-native";
import { cashbookSchema, type CashbookInput } from "@repo/shared/schemas";
import type { Account } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { TextField } from "@/components/common/TextField";
import { PickerField } from "@/components/common/PickerField";
import { Button } from "@/components/common/Button";
import { QuickAddParseHints, type QuickAddParseHintsProps } from "@/components/common/QuickAddParseHints";
import { useTheme } from "@/theme/ThemeProvider";

interface AddCashbookSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: CashbookInput) => void;
  accounts: Account[];
  editing?: CashbookInput;
  initialValues?: Partial<CashbookInput>;
  parseHints?: QuickAddParseHintsProps;
}

const FLOW_OPTIONS = [
  { label: "Gave", value: "Gave" },
  { label: "Received", value: "Received" },
];

/** Mobile equivalent of CashbookForm.tsx. */
export function AddCashbookSheet({
  visible,
  onClose,
  onSubmit,
  accounts,
  editing,
  initialValues,
  parseHints,
}: AddCashbookSheetProps) {
  const { theme } = useTheme();
  const form = useForm<CashbookInput>({
    resolver: zodResolver(cashbookSchema),
    defaultValues: editing ?? {
      flow: initialValues?.flow ?? "Gave",
      amount: initialValues?.amount,
      counterparty: initialValues?.counterparty,
      notes: initialValues?.notes,
      date: initialValues?.date ?? new Date().toISOString().split("T")[0],
    },
  });
  const accountOptions = accounts.map((a) => ({ label: a.name, value: a.id }));

  function handleSubmit(data: CashbookInput) {
    onSubmit(data);
    form.reset();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: theme.background }}
      >
        <View
          className="flex-row items-center justify-between border-b px-4 py-3.5"
          style={{
            backgroundColor: theme.surfaceContainer || theme.card,
            borderBottomColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
          }}
        >
          <AppText className="text-base font-semibold text-foreground">
            {editing ? "Edit Entry" : "Add Entry"}
          </AppText>
          <Pressable onPress={onClose} hitSlop={14} className="rounded-full bg-muted/60 p-1.5 active:bg-muted">
            <X size={18} color={theme.foreground} />
          </Pressable>
        </View>

        {parseHints && <QuickAddParseHints {...parseHints} />}

        <ScrollView
          contentContainerClassName="gap-4 p-4"
          style={{ backgroundColor: theme.background }}
        >
          <PickerField
            label="Flow"
            value={form.watch("flow")}
            options={FLOW_OPTIONS}
            onChange={(v) => form.setValue("flow", v as CashbookInput["flow"])}
          />

          <Controller
            control={form.control}
            name="date"
            render={({ field, fieldState }) => (
              <TextField label="Date" value={field.value} onChangeText={field.onChange} placeholder="YYYY-MM-DD" error={fieldState.error?.message} />
            )}
          />

          <Controller
            control={form.control}
            name="counterparty"
            render={({ field, fieldState }) => (
              <TextField label="Counterparty" value={field.value} onChangeText={field.onChange} placeholder="Name" error={fieldState.error?.message} />
            )}
          />

          <Controller
            control={form.control}
            name="amount"
            render={({ field, fieldState }) => (
              <TextField
                label="Amount"
                keyboardType="decimal-pad"
                value={field.value ? String(field.value) : ""}
                onChangeText={(t) => field.onChange(t ? Number(t) : undefined)}
                placeholder="0.00"
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            control={form.control}
            name="due_date"
            render={({ field }) => (
              <TextField label="Due Date (optional)" value={field.value ?? ""} onChangeText={field.onChange} placeholder="YYYY-MM-DD" />
            )}
          />

          <Controller
            control={form.control}
            name="account_used_id"
            render={({ field }) => (
              <PickerField label="Account Used (optional)" value={field.value ?? undefined} options={accountOptions} onChange={field.onChange} />
            )}
          />

          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <TextField label="Notes" value={field.value} onChangeText={field.onChange} placeholder="Optional notes" multiline />
            )}
          />
        </ScrollView>

        <View
          className="flex-row items-center gap-3 border-t p-4"
          style={{
            backgroundColor: theme.surfaceContainer || theme.card,
            borderTopColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
          }}
        >
          <Button
            variant="outline"
            size="lg"
            className="flex-1 h-12 rounded-2xl"
            onPress={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="default"
            size="lg"
            className="flex-1 h-12 rounded-2xl"
            onPress={form.handleSubmit(handleSubmit)}
            disabled={form.formState.isSubmitting}
          >
            {editing ? "Save Changes" : "Save Entry"}
          </Button>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
