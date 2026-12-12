import { useState, useMemo } from "react";
import { View, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus } from "lucide-react-native";
import { useCashbook } from "@/hooks/useCashbook";
import { useAccounts } from "@/hooks/useAccounts";
import { formatINR } from "@repo/shared/utils";

import { AppText } from "@/components/common/AppText";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { AppHeader } from "@/components/common/AppHeader";
import {
  PaginationControl,
  PaginationHeader,
} from "@/components/common/PaginationControl";
import { EmptyTableRows } from "@/components/common/EmptyTableRows";
import { Button } from "@/components/common/Button";
import { CounterpartySummaryCard } from "@/components/cashbook/CounterpartySummaryCard";
import {
  CashbookListItem,
  type CashbookListItemData,
} from "@/components/cashbook/CashbookListItem";
import { AddCashbookSheet } from "@/components/cashbook/AddCashbookSheet";
import { Dialog } from "@/components/common/Dialog";
import { useTheme } from "@/theme/ThemeProvider";

export default function CashbookScreen() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<"people" | "all">("people");
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5); // Default 5 rows per page
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const { data: accounts } = useAccounts(true);
  const {
    data: entries,
    summary,
    isLoading,
    error,
    createCashbook,
    deleteCashbook,
  } = useCashbook();

  const rawEntries = entries ?? [];
  const totalEntriesCount = rawEntries.length;
  const paginatedEntries = useMemo(() => {
    return rawEntries.slice(page * pageSize, (page + 1) * pageSize);
  }, [rawEntries, page, pageSize]);

  const totalGiven = summary
    ? Object.values(summary).reduce((acc, c) => acc + c.totalGiven, 0)
    : 0;
  const totalReceived = summary
    ? Object.values(summary).reduce((acc, c) => acc + c.totalReceived, 0)
    : 0;
  const netPosition = totalGiven - totalReceived;
  const isNetPositive = netPosition >= 0;
  const netPositionColor = netPosition === 0 ? theme.foreground : theme.success;

  const handleDelete = (id: string) => {
    setDeleteTargetId(id);
  };

  const isDockVisible = activeTab === "all" && totalEntriesCount > 0;

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: theme.background }}
      edges={["top"]}
    >
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: isDockVisible ? 80 : 96,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Cashbook</AppText>
          <Button size="sm" variant="primary" className="rounded-full" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={() => setShowAddSheet(true)}>
            Add entry
          </Button>
        </View>

        {isLoading && (
          <View className="py-4 items-center">
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        )}

        {error && (
          <View
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: theme.destructiveSubtle || "#fee2e2",
              borderColor: theme.destructive,
            }}
          >
            <AppText className="text-xs text-destructive">{error.message}</AppText>
          </View>
        )}

        <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
          <View className="gap-1">
            <AppText className="text-sm text-muted-foreground">Net position</AppText>
            <AppText
              style={{
                fontSize: 26,
                lineHeight: 32,
                fontWeight: "600",
                color: isNetPositive ? netPositionColor : theme.destructive,
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatINR(Math.abs(netPosition))}
              {netPosition === 0 ? "" : isNetPositive ? " owed to you" : " you owe"}
            </AppText>
          </View>
          <View className="flex-row border-t pt-3" style={{ borderTopColor: theme.border }}>
            <View className="flex-1 gap-0.5">
              <AppText className="text-xs text-muted-foreground">Receivable</AppText>
              <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.success, fontVariant: ["tabular-nums"] }}>
                {formatINR(totalGiven)}
              </AppText>
            </View>
            <View className="flex-1 gap-0.5 pl-3" style={{ borderLeftWidth: 1, borderLeftColor: theme.border }}>
              <AppText className="text-xs text-muted-foreground">Payable</AppText>
              <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.destructive, fontVariant: ["tabular-nums"] }}>
                {formatINR(totalReceived)}
              </AppText>
            </View>
          </View>
        </View>

        {/* Tab Toggle: By Person vs All Entries */}
        <SegmentedControl
          options={[
            { label: "People", value: "people" },
            { label: `All entries (${totalEntriesCount})`, value: "all" },
          ]}
          value={activeTab}
          onChange={(val: string) => {
            setActiveTab(val as "people" | "all");
            setPage(0);
          }}
        />

        {/* Header Telemetry row for All Entries view */}
        {activeTab === "all" && totalEntriesCount > 0 && (
          <PaginationHeader
            page={page}
            pageSize={pageSize}
            totalCount={totalEntriesCount}
            onOpenSheet={() => setSheetVisible(true)}
          />
        )}

        {activeTab === "people" && (
          <View className="gap-2">
            {!summary || Object.keys(summary).length === 0 ? (
              <View className="items-center justify-center gap-2 p-8">
                <AppText className="text-base font-semibold text-foreground">No people yet</AppText>
                <AppText className="text-center text-sm text-muted-foreground">
                  Log money you gave or received to see who owes whom.
                </AppText>
              </View>
            ) : (
              <>
                <View className="flex-row items-center justify-between px-1">
                  <AppText className="text-lg font-semibold text-foreground">People</AppText>
                  <AppText className="text-sm text-muted-foreground">{Object.keys(summary).length} contacts</AppText>
                </View>
                <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
                  {Object.entries(summary).map(([name, data], index) => (
                    <CounterpartySummaryCard
                      key={name}
                      showDivider={index > 0}
                      counterparty={name}
                      totalGiven={data.totalGiven}
                      totalReceived={data.totalReceived}
                      netBalance={data.netBalance}
                      hasOverdue={data.hasOverdue}
                    />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {/* All Raw Entries List with Pagination */}
        {activeTab === "all" && (
          <View className="gap-2.5">
            {!entries || entries.length === 0 ? (
              <View className="items-center justify-center p-8 gap-2">
                <AppText className="text-sm font-medium text-muted-foreground">
                  No records yet
                </AppText>
              </View>
            ) : (
              <>
                {paginatedEntries.map((entry) => {
                  const itemData: CashbookListItemData = {
                    id: entry.id,
                    date: entry.date,
                    counterparty: entry.counterparty,
                    flow: entry.flow,
                    amount: entry.amount,
                    dueDate: entry.due_date ?? null,
                  };
                  return (
                    <CashbookListItem
                      key={entry.id}
                      entry={itemData}
                      onPress={() => {}}
                      onDelete={handleDelete}
                    />
                  );
                })}
                {/* Null row handling spacer */}
                <EmptyTableRows
                  currentCount={paginatedEntries.length}
                  pageSize={pageSize}
                  rowHeight={72}
                />
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Pagination Dock (All Entries view) */}
      {isDockVisible && (
        <View
          className="px-4 py-2 border-t"
          style={{
            backgroundColor: theme.surfaceContainer || theme.card,
            borderColor: theme.outlineVariant
              ? `${theme.outlineVariant}33`
              : theme.border,
          }}
        >
          <PaginationControl
            page={page}
            pageSize={pageSize}
            totalCount={totalEntriesCount}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[5, 10, 25, 50, 100]}
            showTelemetry={false}
            sheetVisible={sheetVisible}
            onSheetVisibilityChange={setSheetVisible}
          />
        </View>
      )}

      {/* Add Cashbook Sheet */}
      <AddCashbookSheet
        visible={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        accounts={accounts ?? []}
        onSubmit={(data) => createCashbook(data)}
      />

      {/* React Native Delete Cashbook Confirmation Dialog */}
      <Dialog
        visible={!!deleteTargetId}
        title="Delete this entry?"
        description="The entry is removed and balances are recalculated. You cannot undo this."
        confirmLabel="Delete entry"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (deleteTargetId) {
            deleteCashbook(deleteTargetId);
            setDeleteTargetId(null);
          }
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </SafeAreaView>
  );
}
