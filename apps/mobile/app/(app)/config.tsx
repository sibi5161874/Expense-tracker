import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { Pencil, Plus } from "lucide-react-native";
import type { AccountInput, BudgetLimitInput, CategoryInput, RecurringTransactionInput } from "@repo/shared/schemas";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useBudgetLimits } from "@/hooks/useBudgetLimits";
import { useRecurringTransactions } from "@/hooks/useRecurringTransactions";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { RecurringTransactionSheet } from "@/components/transactions/RecurringTransactionSheet";
import { formatShortDate } from "@/lib/cashflowReports";
import { useFxRates } from "@/hooks/useFxRates";
import { useAllTimeTransactions, useTransactionsInRange } from "@/hooks/useReportsData";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { ProgressBar } from "@/components/common/ProgressBar";
import { SkeletonCard, SkeletonList } from "@/components/common/Skeleton";
import { AccountSheet } from "@/components/config/AccountSheet";
import { AddBudgetLimitSheet } from "@/components/config/AddBudgetLimitSheet";
import { CategorySheet } from "@/components/config/CategorySheet";
import { usePrivacy, MASKED_AMOUNT } from "@/lib/privacy";
import { buildBudgetRows, formatInCurrency, monthBounds, summarizeAccounts, type AccountRow, type BudgetRow } from "@/lib/configView";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type Tab = "accounts" | "categories" | "budgets" | "recurring";

const TABS: Array<{ value: Tab; label: string; title: string; addLabel: string }> = [
  { value: "accounts", label: "Accounts", title: "Linked accounts", addLabel: "Add account" },
  { value: "categories", label: "Categories", title: "Categories", addLabel: "Add category" },
  { value: "budgets", label: "Budgets", title: "Budget limits", addLabel: "Set limit" },
  { value: "recurring", label: "Recurring", title: "Recurring", addLabel: "Add" },
];

const CATEGORY_GROUPS: Array<CategoryInput["type"]> = ["Expense", "Income", "Transfer"];

type SheetState =
  | { kind: "closed" }
  | { kind: "account"; id?: string; editing?: AccountInput }
  | { kind: "category"; id?: string; editing?: CategoryInput }
  | { kind: "budget"; id?: string; editing?: BudgetLimitInput }
  | { kind: "recurring"; id?: string; editing?: RecurringTransactionInput };

type PendingDelete = { kind: "account" | "category" | "budget" | "recurring"; id: string; name: string } | null;

function isTab(value: unknown): value is Tab {
  return value === "accounts" || value === "categories" || value === "budgets" || value === "recurring";
}

function budgetColor(status: BudgetRow["status"], theme: ResolvedTheme): string {
  const colors: Record<BudgetRow["status"], string> = { ok: theme.primary, warning: theme.warning, over: theme.destructive };
  return colors[status];
}

function deleteCopy(kind: NonNullable<PendingDelete>["kind"]): string {
  const copy: Record<NonNullable<PendingDelete>["kind"], string> = {
    account: "This account has no transactions, so nothing else changes.",
    category: "Transactions keep their amounts but lose this label, and any budget limit on it is removed.",
    budget: "Spending in this category is no longer checked against a limit.",
    recurring: "Entries it already logged stay. Nothing new is logged from it.",
  };
  return copy[kind];
}

function TypePill({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-surface-container px-2.5 py-0.5">
      <AppText variant="labelMd">{label}</AppText>
    </View>
  );
}

function AccountRowView({ row, onPress }: { row: AccountRow; onPress: () => void }) {
  const { theme } = useTheme();
  const { masked } = usePrivacy();
  const { account, balance } = row;
  const amountText = masked ? MASKED_AMOUNT : formatInCurrency(balance, account.currency);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${account.name}, ${account.type}, ${amountText}${account.is_active ? "" : ", inactive"}. Edit`}
      className="min-h-[72px] flex-row items-center gap-3 px-5 py-4 active:bg-surface-container-low"
      style={{ opacity: account.is_active ? 1 : 0.6 }}
    >
      <View className="flex-1 gap-1.5">
        <View className="flex-row items-center gap-2">
          <TypePill label={account.type} />
          <AppText variant="monoSm" className="text-on-surface-variant">
            {account.currency}
          </AppText>
          {account.is_active ? null : <TypePill label="Inactive" />}
        </View>
        <AppText variant="titleMd" numberOfLines={1}>
          {account.name}
        </AppText>
      </View>
      <AppText variant="monoMd" style={{ color: balance < 0 ? theme.destructive : theme.foreground }} numberOfLines={1}>
        {amountText}
      </AppText>
      <Pencil size={18} color={theme.onSurfaceVariant} />
    </Pressable>
  );
}

function BudgetRowView({ row, onPress }: { row: BudgetRow; onPress: () => void }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const left = row.limit - row.spent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.categoryName}: ${money(row.spent)} of ${money(row.limit)} spent this month. Edit`}
      className="gap-2.5 px-5 py-4 active:bg-surface-container-low"
    >
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="titleMd" className="flex-1" numberOfLines={1}>
          {row.categoryName}
        </AppText>
        <AppText variant="monoSm" className="text-on-surface-variant">
          {`${money(row.spent)} / ${money(row.limit)}`}
        </AppText>
      </View>
      <ProgressBar value={row.progress * 100} color={budgetColor(row.status, theme)} accessibilityLabel={`${Math.round(row.progress * 100)}% of the limit used`} />
      <AppText variant="bodyMd" style={{ color: left < 0 ? theme.destructive : theme.onSurfaceVariant }}>
        {left < 0 ? `${money(-left)} over this month` : `${money(left)} left this month`}
      </AppText>
    </Pressable>
  );
}

function ListCard({ children }: { children: React.ReactNode[] }) {
  const { theme } = useTheme();
  return (
    <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
      {children.map((child, i) => (
        <View key={i} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export default function ConfigScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(isTab(params.tab) ? params.tab : "accounts");
  const [sheet, setSheet] = useState<SheetState>({ kind: "closed" });
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const accountsQuery = useAccounts();
  const categoriesQuery = useCategories();
  const budgetsQuery = useBudgetLimits();
  const recurringQuery = useRecurringTransactions();
  const allTransactions = useAllTimeTransactions();
  const { rates } = useFxRates();
  const month = monthBounds(isoDaysAgo(0));
  const monthTransactions = useTransactionsInRange(month.from, month.to);

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];

  const summary = useMemo(() => summarizeAccounts(accounts, allTransactions.data ?? [], rates), [accounts, allTransactions.data, rates]);
  const budgetRows = useMemo(() => buildBudgetRows(budgets, categories, monthTransactions.data ?? []), [budgets, categories, monthTransactions.data]);
  const usedAccountIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of allTransactions.data ?? []) {
      ids.add(t.from_account_id);
      if (t.to_account_id) ids.add(t.to_account_id);
    }
    return ids;
  }, [allTransactions.data]);
  const active = TABS.find((t) => t.value === tab) ?? TABS[0]!;

  const loading = { accounts: accountsQuery.isLoading, categories: categoriesQuery.isLoading, budgets: budgetsQuery.isLoading || categoriesQuery.isLoading, recurring: recurringQuery.isLoading }[tab];
  const loadError = { accounts: accountsQuery.error, categories: categoriesQuery.error, budgets: budgetsQuery.error, recurring: recurringQuery.error }[tab];

  function openNew() {
    const next: Record<Tab, SheetState> = { accounts: { kind: "account" }, categories: { kind: "category" }, budgets: { kind: "budget" }, recurring: { kind: "recurring" } };
    setSheet(next[tab]);
  }

  function refresh() {
    return Promise.all([
      accountsQuery.refetch(),
      categoriesQuery.refetch(),
      budgetsQuery.refetch(),
      recurringQuery.refetch(),
      allTransactions.refetch(),
      monthTransactions.refetch(),
    ]);
  }

  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh } = usePullToRefresh(refresh);

  function confirmDelete() {
    if (!pendingDelete) return;
    const { kind, id, name } = pendingDelete;
    setPendingDelete(null);
    setSheet({ kind: "closed" });
    const onError = (err: unknown) => setNotice(`Could not delete ${name}: ${err instanceof Error ? err.message : String(err)}`);
    if (kind === "account") accountsQuery.deleteAccount(id, { onError });
    if (kind === "category") categoriesQuery.deleteCategory(id, { onError });
    if (kind === "budget") budgetsQuery.deleteBudgetLimit(id, { onError });
    if (kind === "recurring") recurringQuery.deleteRecurringTransaction(id, { onError });
  }

  function renderAccounts() {
    if (accounts.length === 0) {
      return <EmptyState illustration="bankAccounts" primaryAction={{ onPress: openNew }} />;
    }
    return (
      <>
        <View className="flex-row items-start justify-between gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
          <View className="flex-1 gap-1">
            <AppText variant="labelLg" className="text-on-surface-variant">
              Total balance (active accounts)
            </AppText>
            <AmountText value={summary.totalInr} variant="displayMd" colorBySign={false} />
          </View>
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: theme.primaryContainer }}>
            <AppText variant="monoSm" style={{ color: theme.onPrimaryContainer }}>
              {`${summary.activeCount} active`}
            </AppText>
          </View>
        </View>
        {summary.unconverted.length > 0 ? (
          <InlineAlert tone="warning">{`${summary.unconverted.join(", ")} balances are left out of the total until exchange rates load.`}</InlineAlert>
        ) : null}
        <ListCard>
          {summary.rows.map((row) => (
            <AccountRowView
              key={row.account.id}
              row={row}
              onPress={() => {
                const { name, type, opening_balance, currency, is_active } = row.account;
                setSheet({ kind: "account", id: row.account.id, editing: { name, type, opening_balance, currency, is_active } });
              }}
            />
          ))}
        </ListCard>
        {summary.rows.some((r) => r.account.currency !== "INR") ? (
          <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
            Foreign balances are shown in their own currency and converted to INR for the total.
          </AppText>
        ) : null}
      </>
    );
  }

  function renderCategories() {
    if (categories.length === 0) {
      return <EmptyState illustration="categories" primaryAction={{ onPress: openNew }} />;
    }
    return CATEGORY_GROUPS.filter((group) => categories.some((c) => c.type === group)).map((group) => (
      <View key={group} className="gap-2">
        <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
          {`${group} (${categories.filter((c) => c.type === group).length})`}
        </AppText>
        <ListCard>
          {categories
            .filter((c) => c.type === group)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setSheet({ kind: "category", id: c.id, editing: { name: c.name, type: c.type as CategoryInput["type"] } })}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}. Edit`}
                className="min-h-14 flex-row items-center gap-3 px-5 py-3.5 active:bg-surface-container-low"
              >
                <AppText variant="bodyLg" className="flex-1" numberOfLines={1}>
                  {c.name}
                </AppText>
                <Pencil size={18} color={theme.onSurfaceVariant} />
              </Pressable>
            ))}
        </ListCard>
      </View>
    ));
  }

  function renderBudgets() {
    if (budgetRows.length === 0) {
      return <EmptyState illustration="budgets" primaryAction={{ onPress: openNew }} />;
    }
    const over = budgetRows.filter((r) => r.status === "over").length;
    return (
      <>
        <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
          {over > 0 ? `${over} of ${budgetRows.length} limits are over for this month.` : `Spending this month against ${budgetRows.length} limits.`}
        </AppText>
        <ListCard>
          {budgetRows.map((row) => (
            <BudgetRowView
              key={row.id}
              row={row}
              onPress={() => setSheet({ kind: "budget", id: row.id, editing: { category_id: row.categoryId, monthly_limit: row.limit } })}
            />
          ))}
        </ListCard>
      </>
    );
  }

  function renderRecurring() {
    const items = [...(recurringQuery.data ?? [])].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.next_run_date.localeCompare(b.next_run_date));
    if (items.length === 0) {
      return <EmptyState illustration="recurring" primaryAction={{ onPress: openNew }} />;
    }
    const monthlyOut = items
      .filter((r) => r.is_active && r.type === "Expense")
      .reduce((sum, r) => sum + r.amount * ({ Weekly: 52 / 12, Monthly: 1, Quarterly: 1 / 3, Yearly: 1 / 12 } as Record<string, number>)[r.frequency]!, 0);
    return (
      <>
        <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
          {`About ${money(monthlyOut)} a month goes out on autopilot. Entries are logged on their date when the app is opened.`}
        </AppText>
        <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
          {items.map((r, i) => (
            <Pressable
              key={r.id}
              onPress={() =>
                setSheet({
                  kind: "recurring",
                  id: r.id,
                  editing: {
                    type: r.type as RecurringTransactionInput["type"],
                    category_id: r.category_id,
                    amount: r.amount,
                    from_account_id: r.from_account_id,
                    to_account_id: r.to_account_id,
                    notes: r.notes ?? undefined,
                    frequency: r.frequency as RecurringTransactionInput["frequency"],
                    next_run_date: r.next_run_date,
                    is_active: r.is_active,
                  },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`${r.notes || r.type}, ${money(r.amount)} ${r.frequency.toLowerCase()}, next ${formatShortDate(r.next_run_date)}${r.is_active ? "" : ", paused"}. Edit`}
              className="min-h-[64px] flex-row items-center gap-3 px-5 py-3.5 active:bg-surface-container-low"
              style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.outlineVariant, opacity: r.is_active ? 1 : 0.6 }}
            >
              <View className="flex-1 gap-0.5">
                <AppText variant="bodyLg" numberOfLines={1}>
                  {r.notes || categories.find((c) => c.id === r.category_id)?.name || r.type}
                </AppText>
                <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                  {`${r.frequency} · ${r.is_active ? `next ${formatShortDate(r.next_run_date)}` : "paused"}`}
                </AppText>
              </View>
              <AppText variant="monoMd" style={{ color: r.type === "Income" ? theme.success : theme.foreground }}>
                {`${r.type === "Income" ? "+" : ""}${money(r.amount)}`}
              </AppText>
            </Pressable>
          ))}
        </View>
      </>
    );
  }

  const content: Record<Tab, () => React.ReactNode> = { accounts: renderAccounts, categories: renderCategories, budgets: renderBudgets, recurring: renderRecurring };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title={active.title}
        actions={
          <Button size="sm" onPress={openNew} leadingIcon={<Plus size={16} color={theme.onPrimary} />}>
            {active.addLabel}
          </Button>
        }
      />

      <View className="border-b border-outline-variant">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
          {TABS.map((t) => (
            <Chip key={t.value} label={t.label} selected={tab === t.value} onPress={() => setTab(t.value)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {notice ? <InlineAlert tone="error">{notice}</InlineAlert> : null}
        {loadError ? (
          <InlineAlert tone="error" action={<Button variant="ghost" size="sm" onPress={refresh}>Retry</Button>}>
            {`Could not load ${active.label.toLowerCase()}: ${loadError.message}`}
          </InlineAlert>
        ) : null}
        {loading ? (
          <>
            {tab === "accounts" ? <SkeletonCard lines={1} /> : null}
            <SkeletonList rows={4} />
          </>
        ) : null}
        {!loading && !loadError ? content[tab]() : null}
      </ScrollView>

      {sheet.kind === "account" ? (
        <AccountSheet
          visible
          editing={sheet.editing}
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={(data) => (sheet.id ? accountsQuery.updateAccount({ id: sheet.id, data }) : accountsQuery.createAccount(data))}
          hasTransactions={!!sheet.id && usedAccountIds.has(sheet.id)}
          onDelete={
            sheet.id && allTransactions.data && !usedAccountIds.has(sheet.id)
              ? () => setPendingDelete({ kind: "account", id: sheet.id!, name: sheet.editing?.name ?? "this account" })
              : undefined
          }
        />
      ) : null}

      {sheet.kind === "category" ? (
        <CategorySheet
          visible
          editing={sheet.editing}
          defaultType="Expense"
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={(data) => (sheet.id ? categoriesQuery.updateCategory({ id: sheet.id, data }) : categoriesQuery.createCategory(data))}
          onDelete={sheet.id ? () => setPendingDelete({ kind: "category", id: sheet.id!, name: sheet.editing?.name ?? "this category" }) : undefined}
        />
      ) : null}

      {sheet.kind === "budget" ? (
        <AddBudgetLimitSheet
          visible
          editing={sheet.editing}
          categories={categories}
          takenCategoryIds={budgets.map((b) => b.category_id)}
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={(data) => (sheet.id ? budgetsQuery.updateBudgetLimit({ id: sheet.id, data }) : budgetsQuery.createBudgetLimit(data))}
          onDelete={
            sheet.id
              ? () =>
                  setPendingDelete({
                    kind: "budget",
                    id: sheet.id!,
                    name: `the ${categories.find((c) => c.id === sheet.editing?.category_id)?.name ?? ""} limit`,
                  })
              : undefined
          }
        />
      ) : null}

      {sheet.kind === "recurring" ? (
        <RecurringTransactionSheet
          visible
          editing={sheet.editing}
          accounts={accounts}
          categories={categories}
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={(data) => (sheet.id ? recurringQuery.updateRecurringTransaction({ id: sheet.id, data }) : recurringQuery.createRecurringTransaction(data))}
          onDelete={sheet.id ? () => setPendingDelete({ kind: "recurring", id: sheet.id!, name: sheet.editing?.notes ? `"${sheet.editing.notes}"` : "this recurring entry" }) : undefined}
        />
      ) : null}

      <Dialog
        visible={pendingDelete !== null}
        title={pendingDelete ? `Delete ${pendingDelete.name}?` : ""}
        description={pendingDelete ? deleteCopy(pendingDelete.kind) : ""}
        confirmLabel="Delete"
        cancelLabel="Keep it"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </SafeAreaView>
  );
}
