import { useEffect, useMemo, useState } from "react";
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Sparkles, X, Wallet } from "lucide-react-native";
import { useQuickAdd } from "@repo/shared/hooks";
import { parseQuickAdd } from "@repo/shared/logic";
import { previewQuickAdd } from "@/lib/quickAddPreview";
import type { TransactionInput, InvestmentLogInput, CashbookInput } from "@repo/shared/schemas";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import { useInvestmentLog } from "@/hooks/useInvestmentLog";
import { useCashbook } from "@/hooks/useCashbook";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { getGroqKey } from "@/lib/quickAddKey";
import { getWidgetDefaultAccounts, type WidgetDefaultAccounts } from "@/lib/widgetDefaultsStorage";
import { toTransactionDefaults, toInvestmentDefaults, toCashbookDefaults } from "@/lib/quickAddDefaults";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { IconButton } from "@/components/common/IconButton";
import { Button } from "@/components/common/Button";
import { AddTransactionSheet } from "@/components/transactions/AddTransactionSheet";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { AddCashbookSheet } from "@/components/cashbook/AddCashbookSheet";
import { UniversalQuickAddSheet, type QuickAddOptionType } from "@/components/shared/UniversalQuickAddSheet";
import { useToast } from "@/contexts/ToastContext";
import { useTheme } from "@/theme/ThemeProvider";

const EXPENSE_PRESETS = [
  { label: "₹100 coffee", text: "Spent 100 on coffee" },
  { label: "₹250 Uber", text: "Paid 250 for uber" },
  { label: "₹500 groceries", text: "500 groceries" },
  { label: "₹1,200 fuel", text: "Spent 1200 petrol" },
];

const INCOME_PRESETS = [
  { label: "₹500 cashback", text: "500 cashback" },
  { label: "₹2,000 freelance", text: "2000 freelance payment" },
  { label: "₹5,000 refund", text: "5000 refund" },
];

type ActiveSheet = "transaction" | "investment" | "cashbook" | null;

export default function QuickAddScreen() {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { type: presetType, mode } = useLocalSearchParams<{ type?: string; mode?: string }>();
  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();
  const { createTransaction } = useTransactions({});
  const { createInvestmentLog } = useInvestmentLog({});
  const { createCashbook } = useCashbook({});
  const isOnline = useNetworkStatus();

  const [input, setInput] = useState("");
  const [apiKey, setApiKey] = useState<string | undefined>(undefined);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [pickerForm, setPickerForm] = useState<Exclude<QuickAddOptionType, "quick-type"> | null>(null);
  const [widgetDefaults, setWidgetDefaults] = useState<WidgetDefaultAccounts>({});

  useEffect(() => {
    getGroqKey().then(setApiKey);
    getWidgetDefaultAccounts().then(setWidgetDefaults);
  }, []);

  const { parse, result, reset } = useQuickAdd({
    isOnline,
    getApiKey: () => apiKey,
  });

  const isIncomePreset = presetType === "income";
  const quickPresets = isIncomePreset ? INCOME_PRESETS : EXPENSE_PRESETS;
  const defaultAccount = accounts?.[0];
  const preview = useMemo(() => previewQuickAdd(parseQuickAdd(input)), [input]);

  useEffect(() => {
    if (!result) return;
    if (result.kind === "investment") setActiveSheet("investment");
    else if (result.kind === "cashbook") setActiveSheet("cashbook");
    else setActiveSheet("transaction");
  }, [result]);

  function handleParse() {
    const trimmed = input.trim();
    if (!trimmed) return;
    parse(trimmed);
  }

  function handleClose() {
    setActiveSheet(null);
    reset();
    router.back();
  }

  async function notifySuccess() {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Haptics are best-effort — never block the save on a device without support.
    }
  }

  async function handleSaveTransaction(data: TransactionInput) {
    await createTransaction({
      ...data,
      type: isIncomePreset ? "Income" : data.type,
      from_account_id: data.from_account_id || widgetDefaults.transactionAccountId || defaultAccount?.id || "",
    });
    await notifySuccess();
    showToast("Transaction added");
    handleClose();
  }

  async function handleSaveInvestment(data: InvestmentLogInput) {
    await createInvestmentLog({
      ...data,
      linked_account_id: data.linked_account_id ?? widgetDefaults.investmentAccountId ?? defaultAccount?.id ?? null,
    });
    await notifySuccess();
    showToast("Investment logged");
    handleClose();
  }

  async function handleSaveCashbook(data: CashbookInput) {
    await createCashbook({
      ...data,
      account_used_id: data.account_used_id ?? widgetDefaults.cashbookAccountId ?? defaultAccount?.id ?? null,
    });
    await notifySuccess();
    showToast("Cashbook entry added");
    handleClose();
  }

  const parseHints = result
    ? {
        sourceText: result.sourceText,
        ambiguities: result.ambiguities,
        usedLLM: result.source === "merged",
        reasoning: result.reasoning,
      }
    : undefined;

  // The widget's "+" button opens straight into the same category picker the dashboard's
  // center FAB uses (UniversalQuickAddSheet), rather than this screen's own text-parse flow —
  // reused as-is, not rebuilt, since it already is the picker the widget redesign calls for.
  if (mode === "picker") {
    return (
      <UniversalQuickAddSheet
        visible
        activeForm={pickerForm}
        onClosePicker={() => router.back()}
        onSelectType={(type) => {
          if (type === "quick-type") {
            router.replace("/quick-add");
            return;
          }
          setPickerForm(type);
        }}
        onCloseForm={() => router.back()}
      />
    );
  }

  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}
      >
        <Pressable style={{ flex: 1 }} onPress={() => router.back()} accessibilityLabel="Close quick add" />

        <View
          className="border-t border-outline-variant bg-surface-container-lowest"
          style={{
            maxHeight: windowHeight - insets.top - 16,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View className="mb-3 self-center rounded-full" style={{ width: 36, height: 4, backgroundColor: theme.outlineVariant }} />

          <View className="mb-3 flex-row items-center gap-3">
            <View className="size-9 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primary }}>
              <AppText variant="titleMd" style={{ color: theme.onPrimary }}>
                K
              </AppText>
            </View>
            <AppText variant="titleLg" className="flex-1" accessibilityRole="header">
              {isIncomePreset ? "Quick add income" : "Quick add"}
            </AppText>
            <IconButton onPress={() => router.back()} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
          >
            <View className="gap-2">
              <View className="flex-row items-center gap-3 rounded-nested border bg-surface-container-low px-4" style={{ borderColor: theme.primary, minHeight: 56 }}>
                <Sparkles size={18} color={theme.primary} />
                <TextInput
                  placeholder="Spent 450 on Swiggy"
                  placeholderTextColor={theme.onSurfaceVariant}
                  value={input}
                  onChangeText={setInput}
                  onSubmitEditing={handleParse}
                  returnKeyType="go"
                  autoFocus
                  accessibilityLabel="Describe the entry"
                  style={{ flex: 1, fontSize: 16, color: theme.foreground, paddingVertical: 12 }}
                />
              </View>
              <View className="min-h-6 flex-row items-center gap-2 px-1" accessibilityLiveRegion="polite">
                {preview.label ? (
                  <>
                    <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: theme.mintTint }}>
                      <AppText variant="labelMd" style={{ color: "#102A12" }}>
                        {`Detected: ${preview.label}`}
                      </AppText>
                    </View>
                    {preview.summary ? (
                      <AppText variant="bodyMd" className="flex-1 text-on-surface-variant" numberOfLines={1}>
                        {preview.summary}
                      </AppText>
                    ) : null}
                  </>
                ) : (
                  <AppText variant="bodyMd" className="text-on-surface-variant">
                    {isOnline && apiKey ? "Parsed on this phone, then refined by your Groq key." : "Parsed on this phone. Works offline."}
                  </AppText>
                )}
              </View>
            </View>

            <View className="gap-2">
              <AppText variant="labelLg" className="text-on-surface-variant">
                Try
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {quickPresets.map((p) => (
                  <Chip key={p.label} label={p.label} selected={input === p.text} onPress={() => setInput(p.text)} />
                ))}
              </View>
            </View>

            {defaultAccount ? (
              <View className="flex-row items-center gap-2 px-1">
                <Wallet size={16} color={theme.onSurfaceVariant} />
                <AppText variant="bodyMd" className="text-on-surface-variant">
                  {`From ${defaultAccount.name} unless you change it on the next step`}
                </AppText>
              </View>
            ) : null}
          </ScrollView>

          <View style={{ paddingTop: 8 }}>
            <Button size="lg" className="w-full" disabled={!input.trim()} onPress={handleParse}>
              Review and save
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>

      {activeSheet === "transaction" && result && (
        <AddTransactionSheet
          key={result.source}
          visible
          onClose={handleClose}
          onSubmit={handleSaveTransaction}
          accounts={accounts ?? []}
          categories={categories ?? []}
          initialValues={{ ...toTransactionDefaults(result, categories), from_account_id: defaultAccount?.id }}
          parseHints={parseHints}
        />
      )}

      {activeSheet === "investment" && result && (
        <AddInvestmentSheet
          key={result.source}
          visible
          onClose={handleClose}
          onSubmit={handleSaveInvestment}
          accounts={accounts ?? []}
          initialValues={toInvestmentDefaults(result)}
          parseHints={parseHints}
        />
      )}

      {activeSheet === "cashbook" && result && (
        <AddCashbookSheet
          key={result.source}
          visible
          onClose={handleClose}
          onSubmit={handleSaveCashbook}
          accounts={accounts ?? []}
          initialValues={toCashbookDefaults(result)}
          parseHints={parseHints}
        />
      )}
    </>
  );
}
