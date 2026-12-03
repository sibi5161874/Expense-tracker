import { useEffect, useState } from "react";
import {
  View,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Sparkles, X, Wallet } from "lucide-react-native";
import { useQuickAdd } from "@repo/shared/hooks";
import type { TransactionInput, InvestmentLogInput, CashbookInput } from "@repo/shared/schemas";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import { useInvestmentLog } from "@/hooks/useInvestmentLog";
import { useCashbook } from "@/hooks/useCashbook";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { getGroqKey } from "@/lib/quickAddKey";
import { toTransactionDefaults, toInvestmentDefaults, toCashbookDefaults } from "@/lib/quickAddDefaults";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { AddTransactionSheet } from "@/components/transactions/AddTransactionSheet";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { AddCashbookSheet } from "@/components/cashbook/AddCashbookSheet";
import { useTheme } from "@/theme/ThemeProvider";

const EXPENSE_PRESETS = [
  { label: "₹100 Coffee", text: "Spent 100 on coffee" },
  { label: "₹250 Uber", text: "Paid 250 for uber" },
  { label: "₹500 Groceries", text: "500 groceries" },
  { label: "₹1,200 Fuel", text: "Spent 1200 petrol" },
];

const INCOME_PRESETS = [
  { label: "₹500 Cashback", text: "500 cashback" },
  { label: "₹2,000 Freelance", text: "2000 freelance payment" },
  { label: "₹5,000 Refund", text: "5000 refund" },
];

type ActiveSheet = "transaction" | "investment" | "cashbook" | null;

export default function QuickAddScreen() {
  const { theme } = useTheme();
  const { type: presetType } = useLocalSearchParams<{ type?: string }>();
  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();
  const { createTransaction } = useTransactions({});
  const { createInvestmentLog } = useInvestmentLog({});
  const { createCashbook } = useCashbook({});
  const isOnline = useNetworkStatus();

  const [input, setInput] = useState("");
  const [apiKey, setApiKey] = useState<string | undefined>(undefined);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

  useEffect(() => {
    getGroqKey().then(setApiKey);
  }, []);

  const { parse, result, reset } = useQuickAdd({
    isOnline,
    getApiKey: () => apiKey,
  });

  const isIncomePreset = presetType === "income";
  const quickPresets = isIncomePreset ? INCOME_PRESETS : EXPENSE_PRESETS;
  const defaultAccount = accounts?.[0];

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
      from_account_id: data.from_account_id || defaultAccount?.id || "",
    });
    await notifySuccess();
    handleClose();
  }

  async function handleSaveInvestment(data: InvestmentLogInput) {
    await createInvestmentLog({
      ...data,
      linked_account_id: data.linked_account_id ?? defaultAccount?.id ?? null,
    });
    await notifySuccess();
    handleClose();
  }

  async function handleSaveCashbook(data: CashbookInput) {
    await createCashbook(data);
    await notifySuccess();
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

  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.6)",
          justifyContent: "flex-end",
        }}
      >
        <Pressable style={{ flex: 1 }} onPress={() => router.back()} />

        <View
          style={{
            backgroundColor: theme.surfaceContainerHigh || theme.card,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: theme.outlineVariant ? `${theme.outlineVariant}30` : theme.border,
            padding: 24,
            gap: 16,
            paddingBottom: Platform.OS === "ios" ? 36 : 24,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.outlineVariant || "#88888840",
              alignSelf: "center",
            }}
          />

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: theme.primaryContainer,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Sparkles size={18} color={theme.primary} />
              </View>
              <AppText style={{ fontSize: 18, fontWeight: "700", color: theme.foreground }}>
                {isIncomePreset ? "Quick-Add Income" : "Quick-Add Transaction"}
              </AppText>
            </View>

            <Pressable
              onPress={() => router.back()}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: theme.surfaceContainerHighest || "#88888815",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} color={theme.foreground} />
            </Pressable>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 16,
              borderWidth: 1.5,
              borderColor: theme.primary,
              backgroundColor: theme.background,
              paddingHorizontal: 14,
              paddingVertical: 10,
              gap: 10,
            }}
          >
            <TextInput
              placeholder="e.g. Spent 450 on Swiggy"
              placeholderTextColor={theme.mutedForeground}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={handleParse}
              autoFocus
              style={{
                flex: 1,
                fontSize: 16,
                color: theme.foreground,
                padding: 0,
              }}
            />
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {quickPresets.map((p) => (
              <Pressable
                key={p.label}
                onPress={() => setInput(p.text)}
                style={({ pressed }) => [
                  {
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 20,
                    backgroundColor: pressed
                      ? (theme.surfaceContainerHighest || "#88888825")
                      : (theme.surfaceContainer || "#88888812"),
                    borderWidth: 1,
                    borderColor: theme.outlineVariant ? `${theme.outlineVariant}30` : "#88888820",
                  },
                ]}
              >
                <AppText style={{ fontSize: 12, color: theme.foreground, fontWeight: "500" }}>
                  {p.label}
                </AppText>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 10, marginTop: 4 }}>
            {defaultAccount && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 }}>
                <Wallet size={14} color={theme.mutedForeground} />
                <AppText style={{ fontSize: 12, color: theme.mutedForeground }}>
                  Debiting: <AppText style={{ fontWeight: "600", color: theme.foreground }}>{defaultAccount.name}</AppText>
                </AppText>
              </View>
            )}

            <Button variant="primary" size="lg" className="w-full" disabled={!input.trim()} onPress={handleParse}>
              Continue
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
