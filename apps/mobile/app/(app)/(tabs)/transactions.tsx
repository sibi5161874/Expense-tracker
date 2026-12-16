import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, ScrollView, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays, FileUp, Plus, Search, X } from "lucide-react-native";
import type { TransactionInput } from "@repo/shared/schemas";
import { formatMonth } from "@repo/shared/utils";
import { useMonthlyOverview, useTransactions } from "@/hooks/useTransactions";
import { useTransactionsList, type TransactionTypeFilter } from "@/hooks/useTransactionsList";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { PaginationControl } from "@/components/common/PaginationControl";
import { AppHeader, IncognitoToggle } from "@/components/common/AppHeader";
import { TransactionListItem } from "@/components/transactions/TransactionListItem";
import { TransactionListSkeleton } from "@/components/transactions/TransactionListSkeleton";
import { TransactionsCalendarView } from "@/components/transactions/TransactionsCalendarView";
import { AddTransactionSheet } from "@/components/transactions/AddTransactionSheet";
import { BankStatementImportSheet } from "@/components/shared/BankStatementImportSheet";
import { useEntitlements } from "@/hooks/useEntitlements";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { useTheme } from "@/theme/ThemeProvider";

type FilterKey = "All" | "Expense" | "Income" | "Transfer";
type ViewMode = "list" | "calendar";

const FILTERS: FilterKey[] = ["All", "Expense", "Income", "Transfer"];
const FILTER_TYPE: Record<FilterKey, TransactionTypeFilter> = {
  All: undefined,
  Expense: "Expense",
  Income: "Income",
  Transfer: "Transfer",
};
const PAGE_SIZES = [20, 50, 100];

type SheetState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; id: string; values: TransactionInput };

export default function TransactionsScreen() {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]!);
  const [filter, setFilter] = useState<FilterKey>("All");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [search, setSearch] = useState("");
  const [sheet, setSheet] = useState<SheetState>({ mode: "closed" });
  const [pagerSheetVisible, setPagerSheetVisible] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const { hasFeature } = useEntitlements();
  const openImport = () => (hasFeature("bankStatementImport") ? setShowImport(true) : router.push("/billing"));

  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();
  const { createTransaction, updateTransaction, deleteTransaction, isCreatePaused, isUpdatePaused } = useTransactions({
    page: 0,
  });
  const { income, expense, netSavings } = useMonthlyOverview(formatMonth(new Date()));
  const list = useTransactionsList({ type: FILTER_TYPE[filter], search, page, pageSize });
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(list.refetch);

  const dayGroups = useMemo(() => groupByDay(list.data), [list.data]);
  const hasQuery = search.trim().length > 0 || filter !== "All";

  const selectFilter = (key: FilterKey) => {
    setFilter(key);
    setViewMode("list");
    setPage(0);
  };

  const openEdit = (id: string) => {
    const tx = list.data.find((row) => row.id === id);
    if (!tx) return;
    setSheet({
      mode: "edit",
      id,
      values: {
        date: tx.date.slice(0, 10),
        type: tx.type,
        amount: tx.amount,
        category_id: tx.category_id,
        from_account_id: tx.from_account_id,
        to_account_id: tx.to_account_id,
        notes: tx.notes ?? undefined,
        sub_category: tx.sub_category ?? undefined,
      },
    });
  };

  // Shows a calm "saved locally" toast the moment a write gets queued offline, rather than
  // going quiet until it eventually syncs (or stays silent for a long time if it stays
  // offline) — mutateAsync's own promise only settles once the write finally succeeds or
  // permanently fails, so it can't signal "queued" on its own; isPaused is the live state
  // that can. wasPaused prevents re-toasting on every render while still paused.
  const wasCreatePaused = useRef(false);
  const wasUpdatePaused = useRef(false);
  useEffect(() => {
    if (isCreatePaused && !wasCreatePaused.current) showToast("Saved locally — will sync when you're back online", { tone: "info" });
    wasCreatePaused.current = isCreatePaused;
  }, [isCreatePaused, showToast]);
  useEffect(() => {
    if (isUpdatePaused && !wasUpdatePaused.current) showToast("Saved locally — will sync when you're back online", { tone: "info" });
    wasUpdatePaused.current = isUpdatePaused;
  }, [isUpdatePaused, showToast]);

  const reportFailure = (action: string) => (err: unknown) => {
    const reason = err instanceof Error ? err.message : "the server rejected the change";
    setMutationError(`Could not ${action}: ${reason}. Your list has been restored.`);
  };

  const submitSheet = (data: TransactionInput) => {
    setMutationError(null);
    const isEdit = sheet.mode === "edit";
    const pending = isEdit ? updateTransaction({ id: sheet.id, data }) : createTransaction(data);
    pending
      .then(() => showToast(isEdit ? "Transaction updated" : "Transaction added"))
      .catch(reportFailure(isEdit ? "save your changes" : "add the transaction"));
    setSheet({ mode: "closed" });
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        title="Transactions"
        showBack={false}
        actions={
          <View className="flex-row items-center gap-1">
            <IncognitoToggle />
            <IconButton
              onPress={openImport}
              accessibilityLabel="Import a bank statement"
              icon={<FileUp size={20} color={theme.onSurfaceVariant} />}
            />
            <Button size="sm" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={() => setSheet({ mode: "create" })}>
              Add
            </Button>
          </View>
        }
      />

      <View className="gap-3 px-4 pb-2 pt-3">
        <View className="h-12 flex-row items-center rounded-full border border-outline-variant bg-surface-container-lowest px-4">
          <Search size={18} color={theme.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={(text) => {
              setSearch(text);
              setPage(0);
            }}
            accessibilityLabel="Search transactions"
            placeholder="Search note, category or account"
            placeholderTextColor={theme.mutedForeground}
            returnKeyType="search"
            className="flex-1 px-3 font-sans text-[15px] text-foreground"
            style={{ paddingVertical: 0 }}
          />
          {search ? (
            <IconButton
              onPress={() => setSearch("")}
              accessibilityLabel="Clear search"
              icon={<X size={16} color={theme.mutedForeground} />}
            />
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((key) => (
            <Chip key={key} label={key} selected={viewMode === "list" && filter === key} onPress={() => selectFilter(key)} />
          ))}
          <Chip
            label="Calendar"
            icon={<CalendarDays size={15} color={viewMode === "calendar" ? theme.onSecondary : theme.foreground} />}
            selected={viewMode === "calendar"}
            onPress={() => setViewMode(viewMode === "calendar" ? "list" : "calendar")}
          />
        </ScrollView>

        {mutationError ? <InlineAlert tone="error">{mutationError}</InlineAlert> : null}

        {viewMode === "list" ? (
          <View className="flex-row rounded-card border border-outline-variant bg-surface-container-lowest px-4 py-3.5" accessibilityLabel="Totals for this month">
            {[
              { label: "Inflow", value: income, sign: "positive" as const, plus: true },
              { label: "Outflow", value: -expense, sign: "negative" as const, plus: false },
              { label: "Net", value: netSavings, sign: "neutral" as const, plus: true },
            ].map((cell, index) => (
              <View
                key={cell.label}
                className="flex-1 gap-0.5"
                style={{ paddingLeft: index === 0 ? 0 : 12, borderLeftWidth: index === 0 ? 0 : 1, borderLeftColor: theme.outlineVariant }}
              >
                <AppText variant="labelMd" className="text-on-surface-variant">
                  {cell.label}
                </AppText>
                <AmountText
                  value={cell.value}
                  sign={cell.value === 0 ? "neutral" : cell.sign}
                  showPlus={cell.plus}
                  variant="monoMd"
                  className={cell.sign === "neutral" ? "text-on-surface" : undefined}
                />
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {viewMode === "calendar" ? (
        <ScrollView className="flex-1" bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
          <TransactionsCalendarView />
        </ScrollView>
      ) : (
        <TransactionList
          isLoading={list.isLoading}
          error={list.error}
          hasQuery={hasQuery}
          groups={dayGroups}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEdit={openEdit}
          onDelete={setDeleteTargetId}
          onAdd={() => setSheet({ mode: "create" })}
          onImport={openImport}
          onClear={() => {
            setSearch("");
            selectFilter("All");
          }}
        />
      )}

      {viewMode === "list" && list.totalCount > pageSize ? (
        <View className="border-t border-outline-variant bg-surface-container-lowest px-4 py-2">
          <PaginationControl
            page={page}
            pageSize={pageSize}
            totalCount={list.totalCount}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(0);
            }}
            pageSizeOptions={PAGE_SIZES}
            showTelemetry={false}
            sheetVisible={pagerSheetVisible}
            onSheetVisibilityChange={setPagerSheetVisible}
          />
        </View>
      ) : null}

      <AddTransactionSheet
        key={sheet.mode === "edit" ? sheet.id : "new"}
        visible={sheet.mode !== "closed"}
        editing={sheet.mode === "edit" ? sheet.values : undefined}
        onClose={() => setSheet({ mode: "closed" })}
        accounts={accounts ?? []}
        categories={categories ?? []}
        onSubmit={submitSheet}
      />

      <Dialog
        visible={!!deleteTargetId}
        title="Delete transaction?"
        description="This removes the transaction and updates your account balance. You cannot undo this."
        confirmLabel="Delete transaction"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (deleteTargetId) {
            setMutationError(null);
            deleteTransaction(deleteTargetId, { onError: reportFailure("delete the transaction") });
          }
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
      <BankStatementImportSheet visible={showImport} onClose={() => setShowImport(false)} onImported={() => void list.refetch()} />
    </SafeAreaView>
  );
}

type Row = ReturnType<typeof useTransactionsList>["data"][number];

interface TransactionListProps {
  isLoading: boolean;
  error: Error | null;
  hasQuery: boolean;
  groups: Array<DayGroup<Row>>;
  refreshing: boolean;
  onRefresh: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onImport: () => void;
  onClear: () => void;
}

function TransactionList({ isLoading, error, hasQuery, groups, refreshing, onRefresh, onEdit, onDelete, onAdd, onImport, onClear }: TransactionListProps) {
  if (isLoading) return <TransactionListSkeleton />;
  if (error) {
    return (
      <View className="px-4 pt-4">
        <InlineAlert tone="error">{`Could not load transactions: ${error.message}. Pull down to retry.`}</InlineAlert>
      </View>
    );
  }
  if (groups.length === 0) {
    return (
      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {hasQuery ? (
          <EmptyState illustration="searchEmpty" primaryAction={{ label: "Clear search and filters", onPress: onClear }} />
        ) : (
          <EmptyState
            illustration="transactions"
            primaryAction={{ onPress: onAdd }}
            secondaryAction={{ label: "Import a statement", onPress: onImport }}
          />
        )}
      </ScrollView>
    );
  }
  return (
    <FlatList
      data={groups}
      keyExtractor={(group) => group.date}
      onRefresh={onRefresh}
      refreshing={refreshing}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 20 }}
      renderItem={({ item: group }) => (
        <View className="gap-2">
          <View className="flex-row items-center justify-between px-1">
            <AppText variant="labelLg" className="text-on-surface-variant">
              {formatDayLabel(group.date)}
            </AppText>
            <AmountText value={group.net} showPlus variant="monoSm" />
          </View>
          <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
            {group.items.map((item, index) => (
              <TransactionListItem
                key={item.id}
                showDivider={index > 0}
                transaction={{
                  id: item.id,
                  date: item.date,
                  type: item.type,
                  amount: item.amount,
                  categoryName: item.category?.name ?? null,
                  accountName: item.from_account?.name ?? null,
                  toAccountName: item.to_account?.name ?? null,
                  notes: item.notes ?? null,
                }}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </View>
        </View>
      )}
    />
  );
}

interface DayGroup<T extends { date: string; type: string; amount: number }> {
  date: string;
  net: number;
  items: T[];
}

function groupByDay<T extends { date: string; type: string; amount: number }>(rows: T[]): Array<DayGroup<T>> {
  const groups = new Map<string, DayGroup<T>>();
  for (const row of rows) {
    const day = row.date.slice(0, 10);
    const group = groups.get(day) ?? { date: day, net: 0, items: [] };
    if (row.type === "Income") group.net += row.amount;
    if (row.type === "Expense") group.net -= row.amount;
    group.items.push(row);
    groups.set(day, group);
  }
  return [...groups.values()];
}

function formatDayLabel(isoDay: string): string {
  const date = new Date(`${isoDay}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86_400_000);
  const short = date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  if (diffDays === 0) return `Today · ${short}`;
  if (diffDays === 1) return `Yesterday · ${short}`;
  return short;
}
