import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { BookOpen, ChevronRight, ReceiptText, Sparkles, TrendingUp, X } from "lucide-react-native";
import type { CashbookInput, InvestmentLogInput, TransactionInput } from "@repo/shared/schemas";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { AddTransactionSheet } from "@/components/transactions/AddTransactionSheet";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { AddCashbookSheet } from "@/components/cashbook/AddCashbookSheet";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import { useInvestmentLog } from "@/hooks/useInvestmentLog";
import { useCashbook } from "@/hooks/useCashbook";
import { useToast } from "@/contexts/ToastContext";
import { useTheme } from "@/theme/ThemeProvider";
import { buildCashbookPeople } from "@/lib/cashbookPeople";
import { isoDaysAgo } from "@/lib/transactionSheet";

export type QuickAddOptionType = "transaction" | "investment" | "cashbook" | "quick-type";

export const LAST_QUICK_ADD_TYPE_KEY = "@kashmap/quick_add_last_type";

const VALID_TYPES = new Set<QuickAddOptionType>(["transaction", "investment", "cashbook", "quick-type"]);

export async function getLastQuickAddType(): Promise<QuickAddOptionType | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_QUICK_ADD_TYPE_KEY);
    return raw && VALID_TYPES.has(raw as QuickAddOptionType) ? (raw as QuickAddOptionType) : null;
  } catch {
    return null;
  }
}

export async function setLastQuickAddType(type: QuickAddOptionType): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_QUICK_ADD_TYPE_KEY, type);
  } catch {
    // Non-blocking storage fallback
  }
}

interface QuickAddOption {
  type: QuickAddOptionType;
  label: string;
  subtitle: string;
  icon: typeof ReceiptText;
  accent: "primary" | "secondary";
}

const OPTIONS: QuickAddOption[] = [
  {
    type: "transaction",
    label: "Expense / Income",
    subtitle: "Log a daily spend, income, or transfer",
    icon: ReceiptText,
    accent: "primary",
  },
  {
    type: "investment",
    label: "Investment",
    subtitle: "Record a stock, mutual fund, SIP, or dividend",
    icon: TrendingUp,
    accent: "primary",
  },
  {
    type: "cashbook",
    label: "Cashbook",
    subtitle: "Track money you gave to or received from someone",
    icon: BookOpen,
    accent: "secondary",
  },
  {
    type: "quick-type",
    label: "Quick Type",
    subtitle: "Type naturally like \"Spent 450 on Swiggy\"",
    icon: Sparkles,
    accent: "secondary",
  },
];

interface UniversalQuickAddSheetProps {
  visible: boolean;
  activeForm: Exclude<QuickAddOptionType, "quick-type"> | null;
  onClosePicker: () => void;
  onSelectType: (type: QuickAddOptionType) => void;
  onCloseForm: () => void;
}

/**
 * Center "+" universal quick-add launcher and modal host.
 * Presents a 4-card BottomSheet menu and opens the selected sheet (or /quick-add),
 * persisting the last choice in AsyncStorage for long-press quick launch.
 */
export function UniversalQuickAddSheet({
  visible,
  activeForm,
  onClosePicker,
  onSelectType,
  onCloseForm,
}: UniversalQuickAddSheetProps) {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();
  const { createTransaction } = useTransactions({ page: 0 });
  const { createInvestmentLog } = useInvestmentLog({});
  const { data: cashbookEntries, createCashbook } = useCashbook({});
  const names = useMemo(() => buildCashbookPeople(cashbookEntries ?? [], isoDaysAgo(0)).map((p) => p.name), [cashbookEntries]);
  const [error, setError] = useState<string | null>(null);

  async function notifySuccess() {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Haptics are best-effort
    }
  }

  function handlePick(type: QuickAddOptionType) {
    setError(null);
    void setLastQuickAddType(type);
    onClosePicker();
    if (type === "quick-type") {
      router.push("/quick-add");
      return;
    }
    onSelectType(type);
  }

  function handleSaveTransaction(data: TransactionInput) {
    setError(null);
    createTransaction(data)
      .then(async () => {
        await notifySuccess();
        showToast("Transaction added");
      })
      .catch((err: unknown) => {
        setError(`Could not add transaction: ${err instanceof Error ? err.message : String(err)}`);
      });
    onCloseForm();
  }

  async function handleSaveInvestment(data: InvestmentLogInput) {
    await createInvestmentLog(data);
    await notifySuccess();
    showToast("Investment logged");
  }

  async function handleSaveCashbook(data: CashbookInput) {
    await createCashbook(data);
    await notifySuccess();
    showToast("Cashbook entry added");
    onCloseForm();
  }

  return (
    <>
      <BottomSheet visible={visible} onClose={onClosePicker} accessibilityLabel="Quick add options">
        <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
          <View className="size-11" />
          <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
            Quick add
          </AppText>
          <IconButton onPress={onClosePicker} accessibilityLabel="Close quick add" icon={<X size={22} color={theme.foreground} />} />
        </View>

        <View className="gap-2.5 px-5 pt-4 pb-2">
          {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const badgeBg = option.accent === "primary" ? theme.primaryContainer : theme.secondaryContainer;
            const badgeFg = option.accent === "primary" ? theme.onPrimaryContainer : theme.onSecondaryContainer;
            return (
              <Pressable
                key={option.type}
                onPress={() => handlePick(option.type)}
                accessibilityRole="button"
                accessibilityLabel={`${option.label}. ${option.subtitle}`}
                className="min-h-[64px] flex-row items-center gap-3.5 rounded-nested border border-outline-variant bg-surface-container-low px-4 py-3 active:opacity-80"
              >
                <View className="size-11 items-center justify-center rounded-icon-badge" style={{ backgroundColor: badgeBg }}>
                  <Icon size={20} color={badgeFg} />
                </View>
                <View className="flex-1 gap-0.5">
                  <AppText variant="titleMd">{option.label}</AppText>
                  <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                    {option.subtitle}
                  </AppText>
                </View>
                <ChevronRight size={18} color={theme.onSurfaceVariant} />
              </Pressable>
            );
          })}
          <AppText variant="labelMd" className="pt-1 text-center text-on-surface-variant">
            Tip: Long-press + to reopen your last choice
          </AppText>
        </View>
      </BottomSheet>

      {activeForm === "transaction" ? (
        <AddTransactionSheet
          visible
          onClose={onCloseForm}
          accounts={accounts ?? []}
          categories={categories ?? []}
          onSubmit={handleSaveTransaction}
        />
      ) : null}

      {activeForm === "investment" ? (
        <AddInvestmentSheet
          visible
          onClose={onCloseForm}
          accounts={accounts ?? []}
          onSubmit={handleSaveInvestment}
        />
      ) : null}

      {activeForm === "cashbook" ? (
        <AddCashbookSheet
          visible
          onClose={onCloseForm}
          accounts={accounts ?? []}
          people={names}
          onSubmit={handleSaveCashbook}
        />
      ) : null}
    </>
  );
}
