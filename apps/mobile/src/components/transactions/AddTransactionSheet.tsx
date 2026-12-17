import { useState } from "react";
import { Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Repeat, Sparkles, X } from "lucide-react-native";
import { transactionSchema, type TransactionInput } from "@repo/shared/schemas";
import { parseQuickAdd } from "@repo/shared/logic";
import type { Account, Category } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { PickerField } from "@/components/common/PickerField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { QuickAddParseHints, type QuickAddParseHintsProps } from "@/components/common/QuickAddParseHints";
import { useRecurringTransactions } from "@/hooks/useRecurringTransactions";
import { categoryIcon } from "@/lib/categoryIcon";
import { toTransactionDefaults } from "@/lib/quickAddDefaults";
import { displayDecimalText, parseDecimalText, sanitizeDecimalText } from "@/lib/decimalInput";
import { addMonthsIso, isoDaysAgo, matchAccountByText } from "@/lib/transactionSheet";
import { useTheme } from "@/theme/ThemeProvider";

interface AddTransactionSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: TransactionInput) => void;
  accounts: Account[];
  categories: Category[];
  editing?: TransactionInput;
  initialValues?: Partial<TransactionInput>;
  parseHints?: QuickAddParseHintsProps;
}

const TYPE_OPTIONS = [
  { value: "Expense", label: "Expense" },
  { value: "Income", label: "Income" },
  { value: "Transfer", label: "Transfer" },
];
const VISIBLE_CATEGORY_CHIPS = 8;
const AMOUNT_CHAR_WIDTH = 27;

/** The web TextInput defaults to ~20 characters wide; size it to the digits so the ₹ prefix
 * stays beside the number at any length. */
function amountInputWidth(text: string): number {
  return Math.min(Math.max(text.length, 1), 10) * AMOUNT_CHAR_WIDTH + 12;
}

/**
 * Stitch add-transaction sheet. The parse row runs the offline quick-add parser and only
 * pre-fills fields; nothing is saved until "Save transaction". "Repeat monthly" also creates a
 * recurring rule starting next month, so this month's entry is never logged twice.
 */
export function AddTransactionSheet({
  visible,
  onClose,
  onSubmit,
  accounts,
  categories,
  editing,
  initialValues,
  parseHints,
}: AddTransactionSheetProps) {
  const { theme } = useTheme();
  const { createRecurringTransaction } = useRecurringTransactions();
  const [parseText, setParseText] = useState("");
  const [parseNote, setParseNote] = useState<string | null>(null);
  const [repeatMonthly, setRepeatMonthly] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [amountText, setAmountText] = useState("");

  const form = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: editing ?? {
      type: initialValues?.type ?? "Expense",
      amount: initialValues?.amount,
      category_id: initialValues?.category_id,
      sub_category: initialValues?.sub_category,
      from_account_id: initialValues?.from_account_id ?? accounts[0]?.id,
      notes: initialValues?.notes,
      date: initialValues?.date ?? isoDaysAgo(0),
    },
  });

  const type = form.watch("type");
  const accountOptions = accounts.map((a) => ({ label: a.name, value: a.id }));
  const typeCategories = categories.filter((c) => c.type === type);
  const visibleCategories = showAllCategories ? typeCategories : typeCategories.slice(0, VISIBLE_CATEGORY_CHIPS);

  function applyParse() {
    const text = parseText.trim();
    if (!text) return;
    const result = parseQuickAdd(text);
    const defaults = toTransactionDefaults(result, categories);
    if (!defaults.amount) {
      setParseNote("No amount found. Try something like “Swiggy 450 HDFC”.");
      return;
    }
    setParseNote(null);
    if (defaults.type) form.setValue("type", defaults.type);
    form.setValue("amount", defaults.amount, { shouldValidate: true });
    if (defaults.category_id) form.setValue("category_id", defaults.category_id);
    if (defaults.notes) form.setValue("notes", defaults.notes);
    if (defaults.date) form.setValue("date", defaults.date);
    const account = matchAccountByText(text, accounts);
    if (account) form.setValue("from_account_id", account.id, { shouldValidate: true });
  }

  async function handleSubmit(data: TransactionInput) {
    setSaveError(null);
    if (repeatMonthly && !editing) {
      setSaving(true);
      try {
        await createRecurringTransaction({ ...data, frequency: "Monthly", next_run_date: addMonthsIso(data.date, 1), is_active: true });
      } catch (err) {
        const reason = err instanceof Error ? err.message : "the server rejected it";
        setSaveError(`Could not set up the monthly repeat: ${reason}. Turn off Repeat monthly to save just this entry.`);
        return;
      } finally {
        setSaving(false);
      }
    }
    onSubmit(data);
    form.reset();
    setAmountText("");
    setParseText("");
    setRepeatMonthly(false);
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={editing ? "Edit transaction" : "Add transaction"}>
      <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
        <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
        <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
          {editing ? "Edit transaction" : "Add transaction"}
        </AppText>
        <View className="size-11" />
      </View>

      {parseHints ? <QuickAddParseHints {...parseHints} /> : null}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 20 }}
        style={{ flexShrink: 1 }}
      >
          <SegmentedControl
            options={TYPE_OPTIONS}
            value={type}
            onChange={(value) => {
              form.setValue("type", value as TransactionInput["type"]);
              form.setValue("category_id", null);
            }}
          />

          {!editing ? (
            <View className="gap-1.5">
              <View
                className="h-14 flex-row items-center rounded-full border"
                style={{ paddingLeft: 20, paddingRight: 6, backgroundColor: `${theme.primary}0F`, borderColor: theme.outlineVariant }}
              >
                <TextInput
                  value={parseText}
                  onChangeText={setParseText}
                  onSubmitEditing={applyParse}
                  returnKeyType="done"
                  placeholder="Swiggy 450 HDFC"
                  placeholderTextColor={theme.mutedForeground}
                  accessibilityLabel="Describe the transaction to fill the form"
                  className="flex-1 font-sans text-[15px] text-foreground"
                  style={{ paddingVertical: 0 }}
                />
                <Pressable
                  onPress={applyParse}
                  disabled={!parseText.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Fill the form from this text"
                  className="h-11 flex-row items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 active:opacity-80 disabled:opacity-50"
                >
                  <Sparkles size={16} color={theme.primary} />
                  <AppText variant="labelLg" className="text-primary">Parse</AppText>
                </Pressable>
              </View>
              {parseNote ? (
                <AppText variant="labelMd" className="px-4 text-on-surface-variant">{parseNote}</AppText>
              ) : null}
            </View>
          ) : null}

          <Controller
            control={form.control}
            name="amount"
            render={({ field, fieldState }) => (
              <View className="gap-1">
                <View
                  className="flex-row items-center justify-center gap-3 border-b pb-2"
                  style={{ borderBottomColor: fieldState.error ? theme.destructive : theme.outlineVariant }}
                >
                  <AppText variant="headlineMd" className="text-on-surface-variant">₹</AppText>
                  <TextInput
                    value={displayDecimalText(amountText, field.value)}
                    onChangeText={(text) => {
                      const cleaned = sanitizeDecimalText(text);
                      setAmountText(cleaned);
                      field.onChange(parseDecimalText(cleaned));
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.outline}
                    accessibilityLabel="Amount in rupees"
                    className="text-center text-foreground"
                    style={{
                      width: amountInputWidth(displayDecimalText(amountText, field.value)),
                      fontFamily: "SourceCodePro_600SemiBold",
                      fontSize: 44,
                      lineHeight: 52,
                      paddingVertical: 0,
                      fontVariant: ["tabular-nums"],
                    }}
                  />
                </View>
                {fieldState.error ? (
                  <AppText variant="labelMd" className="text-center text-destructive">{fieldState.error.message}</AppText>
                ) : null}
              </View>
            )}
          />

          {type !== "Transfer" ? (
            <Controller
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <View className="gap-2">
                  <AppText variant="labelLg" className="text-on-surface-variant">Category</AppText>
                  {typeCategories.length === 0 ? (
                    <AppText variant="bodyMd" className="text-on-surface-variant">
                      No {type.toLowerCase()} categories yet. Add them in Config.
                    </AppText>
                  ) : (
                    <View className="flex-row flex-wrap gap-2">
                      {visibleCategories.map((category) => {
                        const selected = field.value === category.id;
                        const Icon = categoryIcon(type, category.name);
                        return (
                          <Pressable
                            key={category.id}
                            onPress={() => field.onChange(selected ? null : category.id)}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            className="min-h-[44px] flex-row items-center gap-2 rounded-full border px-4 active:opacity-80"
                            style={{
                              backgroundColor: selected ? theme.secondaryContainer : theme.surfaceContainerLowest,
                              borderColor: selected ? theme.secondaryContainer : theme.outlineVariant,
                            }}
                          >
                            <Icon size={16} color={selected ? theme.onSecondaryContainer : theme.onSurfaceVariant} />
                            <AppText variant="labelLg" style={{ color: selected ? theme.onSecondaryContainer : theme.foreground }}>
                              {category.name}
                            </AppText>
                          </Pressable>
                        );
                      })}
                      {typeCategories.length > VISIBLE_CATEGORY_CHIPS ? (
                        <Pressable
                          onPress={() => setShowAllCategories(!showAllCategories)}
                          accessibilityRole="button"
                          className="min-h-[44px] justify-center rounded-full px-4 active:opacity-70"
                        >
                          <AppText variant="labelLg" className="text-primary">
                            {showAllCategories ? "Show fewer" : `All ${typeCategories.length}`}
                          </AppText>
                        </Pressable>
                      ) : null}
                    </View>
                  )}
                </View>
              )}
            />
          ) : null}

          <Controller
            control={form.control}
            name="sub_category"
            render={({ field }) => (
              <TextField label="Sub category" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Optional sub category" />
            )}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={form.control}
                name="from_account_id"
                render={({ field, fieldState }) => (
                  <PickerField
                    label={type === "Transfer" ? "From account" : "Account"}
                    value={field.value}
                    options={accountOptions}
                    onChange={field.onChange}
                    placeholder="Choose account"
                    error={fieldState.error ? "Choose an account" : undefined}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={form.control}
                name="date"
                render={({ field, fieldState }) => (
                  <TextField
                    label="Date"
                    mono
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                    error={fieldState.error?.message}
                  />
                )}
              />
            </View>
          </View>

          <View className="-mt-2 flex-row gap-2">
            {[
              { label: "Today", value: isoDaysAgo(0) },
              { label: "Yesterday", value: isoDaysAgo(1) },
            ].map((option) => (
              <Pressable
                key={option.label}
                onPress={() => form.setValue("date", option.value, { shouldValidate: true })}
                accessibilityRole="button"
                className="min-h-[36px] justify-center rounded-full border border-outline-variant px-3 active:bg-surface-container-low"
              >
                <AppText variant="labelMd">{option.label}</AppText>
              </Pressable>
            ))}
          </View>

          {type === "Transfer" ? (
            <Controller
              control={form.control}
              name="to_account_id"
              render={({ field, fieldState }) => (
                <PickerField
                  label="To account"
                  value={field.value ?? undefined}
                  options={accountOptions.filter((option) => option.value !== form.getValues("from_account_id"))}
                  onChange={field.onChange}
                  placeholder="Choose account"
                  error={fieldState.error?.message}
                />
              )}
            />
          ) : null}

          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => (
              <TextField label="Notes" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Swiggy lunch" />
            )}
          />

          {!editing ? (
            <View className="min-h-[64px] flex-row items-center gap-3 rounded-nested border border-outline-variant bg-surface-container-low px-4">
              <Repeat size={18} color={theme.onSurfaceVariant} />
              <View className="flex-1">
                <AppText variant="labelLg">Repeat monthly</AppText>
                {repeatMonthly ? (
                  <AppText variant="labelMd" className="text-on-surface-variant">Logs again on this date each month</AppText>
                ) : null}
              </View>
              <Switch
                value={repeatMonthly}
                onValueChange={setRepeatMonthly}
                accessibilityLabel="Repeat monthly"
                trackColor={{ false: theme.surfaceContainerHigh, true: theme.primary }}
                thumbColor={theme.surfaceContainerLowest}
              />
            </View>
          ) : null}

          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
      </ScrollView>

      <View className="border-t border-outline-variant px-5 pb-1 pt-4">
        <Button size="lg" className="w-full" onPress={form.handleSubmit(handleSubmit)} loading={saving} disabled={saving}>
          {editing ? "Save changes" : "Save transaction"}
        </Button>
      </View>
    </BottomSheet>
  );
}
