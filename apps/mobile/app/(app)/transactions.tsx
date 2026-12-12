import { useState, useMemo } from "react";
import { View, FlatList, Pressable, TextInput, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, ArrowLeftRight } from "lucide-react-native";
import { formatINR } from "@repo/shared/utils";
import { useTransactions } from "@/hooks/useTransactions";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import {
  PaginationControl,
  PaginationHeader,
} from "@/components/common/PaginationControl";
import { Button } from "@/components/common/Button";
import { TransactionListItem } from "@/components/transactions/TransactionListItem";
import { TransactionListSkeleton } from "@/components/transactions/TransactionListSkeleton";
import { TransactionsCalendarView } from "@/components/transactions/TransactionsCalendarView";
import { AddTransactionSheet } from "@/components/transactions/AddTransactionSheet";
import { AppHeader } from "@/components/common/AppHeader";
import { Dialog } from "@/components/common/Dialog";
import { useTheme } from "@/theme/ThemeProvider";

type FilterType = "All" | "Expense" | "Income" | "Transfer";
type ViewMode = "list" | "calendar";

export default function TransactionsScreen() {
  const { theme } = useTheme();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5); // Default 5 rows per page
  const [filterType, setFilterType] = useState<FilterType>("All");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();
  const {
    data,
    isLoading,
    refetch,
    isRefetching,
    createTransaction,
    deleteTransaction,
  } = useTransactions({ page });

  const rawTransactions = data ?? [];

  const filteredTransactions = useMemo(() => {
    return rawTransactions.filter((tx) => {
      // Filter by type (case-insensitive check for API and schema resilience)
      if (
        filterType !== "All" &&
        tx.type?.toLowerCase() !== filterType.toLowerCase()
      ) {
        return false;
      }
      // Filter by search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const categoryMatch =
          tx.category?.name?.toLowerCase().includes(query) ?? false;
        const notesMatch = tx.notes?.toLowerCase().includes(query) ?? false;
        const accountMatch =
          tx.from_account?.name?.toLowerCase().includes(query) ?? false;
        if (!categoryMatch && !notesMatch && !accountMatch) {
          return false;
        }
      }
      return true;
    });
  }, [rawTransactions, filterType, searchQuery]);

  const totalCount = filteredTransactions.length;
  const paginatedTransactions = useMemo(() => {
    return filteredTransactions.slice(page * pageSize, (page + 1) * pageSize);
  }, [filteredTransactions, page, pageSize]);

  const handleDelete = (id: string) => {
    setDeleteTargetId(id);
  };

  const summary = useMemo(() => {
    const inflow = filteredTransactions.filter((tx) => tx.type === "Income").reduce((sum, tx) => sum + tx.amount, 0);
    const outflow = filteredTransactions.filter((tx) => tx.type === "Expense").reduce((sum, tx) => sum + tx.amount, 0);
    return { inflow, outflow, net: inflow - outflow };
  }, [filteredTransactions]);

  const dayGroups = useMemo(() => groupByDay(paginatedTransactions), [paginatedTransactions]);

  const selectFilter = (type: FilterType) => {
    setFilterType(type);
    setViewMode("list");
    setPage(0);
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack={false} />

      <View className="gap-3 px-4 pb-2 pt-3">
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Transactions</AppText>
          <Button size="sm" variant="primary" className="rounded-full" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={() => setShowAddSheet(true)}>
            Add
          </Button>
        </View>

        <View
          className="h-12 flex-row items-center rounded-full border px-4"
          style={{ backgroundColor: theme.card, borderColor: theme.border }}
        >
          <Search size={16} color={theme.mutedForeground} />
          <TextInput
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setPage(0);
            }}
            accessibilityLabel="Search transactions"
            placeholder="Search merchant, note, or amount"
            placeholderTextColor={theme.mutedForeground}
            className="flex-1 px-3 text-sm text-foreground"
            style={{ paddingVertical: 0 }}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((type) => (
            <Chip
              key={type}
              label={type}
              selected={viewMode === "list" && filterType === type}
              onPress={() => selectFilter(type)}
              activeColor={theme.primary}
            />
          ))}
          <Chip
            label="Calendar"
            selected={viewMode === "calendar"}
            onPress={() => setViewMode(viewMode === "calendar" ? "list" : "calendar")}
            activeColor={theme.primary}
          />
        </ScrollView>

        {viewMode === "list" && (
          <View className="flex-row rounded-2xl border bg-card py-3" style={{ borderColor: theme.border }}>
            {[
              { label: "Inflow", value: `+${formatINR(summary.inflow)}`, color: theme.success },
              { label: "Outflow", value: `-${formatINR(summary.outflow)}`, color: theme.destructive },
              { label: "Net", value: `${summary.net >= 0 ? "+" : "-"}${formatINR(Math.abs(summary.net))}`, color: theme.foreground },
            ].map((cell, index) => (
              <View
                key={cell.label}
                className="flex-1 gap-0.5 px-3"
                style={{ borderLeftWidth: index === 0 ? 0 : 1, borderLeftColor: theme.border }}
              >
                <AppText className="text-xs text-muted-foreground">{cell.label}</AppText>
                <AppText
                  style={{ fontSize: 13, fontWeight: "600", color: cell.color, fontVariant: ["tabular-nums"] }}
                  numberOfLines={1}
                >
                  {cell.value}
                </AppText>
              </View>
            ))}
          </View>
        )}
      </View>

      {viewMode === "calendar" ? (
        <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 96 }}>
          <TransactionsCalendarView />
        </ScrollView>
      ) : isLoading ? (
        <TransactionListSkeleton />
      ) : filteredTransactions.length === 0 ? (
        <View className="flex-1 items-center justify-center gap-3 p-8">
          <View
            className="size-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: theme.primaryContainer }}
          >
            <ArrowLeftRight size={22} color={theme.primary} />
          </View>
          <AppText className="text-base font-semibold text-foreground">
            {searchQuery ? "No matching transactions" : "No transactions yet"}
          </AppText>
          <AppText className="text-center text-sm text-muted-foreground">
            {searchQuery ? "Try a different merchant, note, or amount." : "Add your first transaction to see it here."}
          </AppText>
          {!searchQuery && (
            <Button variant="primary" className="rounded-full" onPress={() => setShowAddSheet(true)}>
              Add transaction
            </Button>
          )}
        </View>
      ) : (
        <FlatList
          data={dayGroups}
          keyExtractor={(group) => group.date}
          onRefresh={refetch}
          refreshing={isRefetching}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 16 }}
          ListHeaderComponent={
            totalCount > 0 ? (
              <PaginationHeader
                page={page}
                pageSize={pageSize}
                totalCount={totalCount}
                onOpenSheet={() => setSheetVisible(true)}
              />
            ) : null
          }
          renderItem={({ item: group }) => (
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-1">
                <AppText className="text-sm font-medium text-muted-foreground">{formatDayLabel(group.date)}</AppText>
                <AppText
                  style={{
                    fontSize: 13,
                    fontWeight: "500",
                    color: group.net < 0 ? theme.destructive : theme.success,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {group.net < 0 ? "-" : "+"}
                  {formatINR(Math.abs(group.net))}
                </AppText>
              </View>
              <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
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
                      notes: item.notes ?? null,
                    }}
                    onPress={() => {}}
                    onDelete={handleDelete}
                  />
                ))}
              </View>
            </View>
          )}
        />
      )}

      {viewMode === "list" && totalCount > 0 && (
        <View className="border-t px-4 py-2" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
          <PaginationControl
            page={page}
            pageSize={pageSize}
            totalCount={totalCount}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[5, 10, 25, 50, 100]}
            showTelemetry={false}
            sheetVisible={sheetVisible}
            onSheetVisibilityChange={setSheetVisible}
          />
        </View>
      )}

      <AddTransactionSheet
        visible={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        accounts={accounts ?? []}
        categories={categories ?? []}
        onSubmit={(data) => createTransaction(data)}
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
            deleteTransaction(deleteTargetId);
            setDeleteTargetId(null);
          }
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </SafeAreaView>
  );
}

const FILTERS: FilterType[] = ["All", "Expense", "Income", "Transfer"];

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
