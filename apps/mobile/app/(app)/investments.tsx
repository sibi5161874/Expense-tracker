import { Fragment, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowDownLeft, ArrowUpRight, Gift, Plus, Search } from "lucide-react-native";
import type { InvestmentLogInput } from "@repo/shared/schemas";
import type { InvestmentLogEntry } from "@repo/shared/types";
import { useAccounts } from "@/hooks/useAccounts";
import { useAllInvestmentLog, useInvestmentLog, useInvestmentLogEntry } from "@/hooks/useInvestmentLog";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SkeletonList } from "@/components/common/Skeleton";
import { TextField } from "@/components/common/TextField";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { formatShortDate, monthLabel } from "@/lib/cashflowReports";
import { describeLogEntry, filterLog, groupLogByMonth, LOG_FILTERS, type CashDirection, type LogFilter } from "@/lib/investmentLogView";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const PAGE = 40;

type SheetState = { kind: "closed" } | { kind: "new" } | { kind: "edit"; id: string; symbol: string };

type ListEntry = NonNullable<ReturnType<typeof useAllInvestmentLog>["data"]>[number];

function toInput(e: InvestmentLogEntry): InvestmentLogInput {
  const corporate = e.action === "BONUS" || e.action === "SPLIT";
  return {
    date: e.date,
    symbol: e.symbol,
    exchange: e.exchange,
    action: e.action,
    quantity: corporate ? (e.bonus_split_extra_units ?? e.quantity) : e.quantity,
    price: e.price,
    fees: e.fees,
    asset_type: e.asset_type as InvestmentLogInput["asset_type"],
    linked_account_id: e.linked_account_id,
    notes: e.notes,
  };
}

function directionStyle(direction: CashDirection, theme: ResolvedTheme) {
  const map: Record<CashDirection, { Icon: typeof ArrowUpRight; bg: string; fg: string; sign: string; amount: string }> = {
    out: { Icon: ArrowUpRight, bg: theme.primaryContainer, fg: theme.onPrimaryContainer, sign: "", amount: theme.foreground },
    in: { Icon: ArrowDownLeft, bg: theme.successSubtle, fg: theme.success, sign: "+", amount: theme.success },
    none: { Icon: Gift, bg: theme.surfaceContainer, fg: theme.foreground, sign: "", amount: theme.onSurfaceVariant },
  };
  return map[direction];
}

function LogRow({ entry, onPress }: { entry: ListEntry; onPress: () => void }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const view = describeLogEntry(entry, money);
  const style = directionStyle(view.direction, theme);
  const amountText = view.direction === "none" ? "—" : `${style.sign}${money(view.amount)}`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${entry.action} ${entry.symbol}, ${view.detail}, ${amountText}, ${formatShortDate(entry.date)}. Edit`}
      className="min-h-[72px] flex-row items-center gap-3 px-5 py-3.5 active:bg-surface-container-low"
    >
      <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: style.bg }}>
        <style.Icon size={18} color={style.fg} />
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <AppText variant="titleMd" numberOfLines={1} style={{ flexShrink: 1 }}>
            {entry.symbol}
          </AppText>
          <View className="rounded-full bg-surface-container px-2 py-0.5">
            <AppText variant="labelSm">{entry.action}</AppText>
          </View>
        </View>
        <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
          {`${view.detail} · ${formatShortDate(entry.date).replace(/ \d{4}$/, "")}`}
        </AppText>
      </View>
      <AppText variant="monoMd" style={{ color: style.amount }}>
        {amountText}
      </AppText>
    </Pressable>
  );
}

export default function InvestmentsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { data: accounts } = useAccounts(true);
  const all = useAllInvestmentLog();
  const { refreshing, onRefresh } = usePullToRefresh(all.refetch);
  const { createInvestmentLog, updateInvestmentLog, deleteInvestmentLog } = useInvestmentLog();
  const [filter, setFilter] = useState<LogFilter>("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [sheet, setSheet] = useState<SheetState>({ kind: "closed" });
  const [pendingDelete, setPendingDelete] = useState<{ id: string; symbol: string } | null>(null);
  const editing = useInvestmentLogEntry(sheet.kind === "edit" ? sheet.id : null);
  const [notice, setNotice] = useState<string | null>(null);

  const entries = all.data ?? [];
  const filtered = useMemo(() => filterLog(entries, filter, query), [entries, filter, query]);
  const shown = useMemo(() => groupLogByMonth(filtered.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit)), [filtered, limit]);

  function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setSheet({ kind: "closed" });
    deleteInvestmentLog(target.id, {
      onError: (err: unknown) => setNotice(`Could not delete the ${target.symbol} entry: ${err instanceof Error ? err.message : String(err)}`),
    });
  }

  function body() {
    if (all.isLoading) return <SkeletonList rows={6} />;
    if (all.error) {
      return (
        <InlineAlert tone="error" action={<Button variant="ghost" size="sm" onPress={() => void all.refetch()}>Retry</Button>}>
          {`Could not load your investment log: ${all.error.message}`}
        </InlineAlert>
      );
    }
    if (entries.length === 0) {
      return (
        <EmptyState
          illustration="portfolio"
          title="No investments logged"
          description="Log a buy, SIP, sell or dividend and your holdings, returns and tax reports are worked out from it."
          primaryAction={{ label: "Log investment", onPress: () => setSheet({ kind: "new" }) }}
          secondaryAction={{ label: "Import on web", onPress: () => router.push("/portfolio") }}
        />
      );
    }
    if (filtered.length === 0) {
      return (
        <EmptyState
          illustration="searchEmpty"
          compact
          title="No matching entries"
          description={query ? `Nothing matches "${query}" in this filter.` : "Nothing logged of this type yet."}
          primaryAction={{
            label: "Clear filters",
            onPress: () => {
              setFilter("all");
              setQuery("");
            },
          }}
        />
      );
    }
    return (
      <>
        {shown.map((group) => (
          <Fragment key={group.key}>
            <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
              {monthLabel(group.key, true)}
            </AppText>
            <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
              {group.entries.map((e, i) => (
                <View key={e.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}>
                  <LogRow entry={e} onPress={() => setSheet({ kind: "edit", id: e.id, symbol: e.symbol })} />
                </View>
              ))}
            </View>
          </Fragment>
        ))}
        {filtered.length > limit ? (
          <Button variant="outline" onPress={() => setLimit((n) => n + PAGE)}>
            {`Show ${Math.min(PAGE, filtered.length - limit)} more of ${filtered.length - limit}`}
          </Button>
        ) : (
          <AppText variant="bodyMd" className="text-center text-on-surface-variant">
            {`${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`}
          </AppText>
        )}
      </>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title="Investment log"
        actions={
          <Button size="sm" onPress={() => setSheet({ kind: "new" })} leadingIcon={<Plus size={16} color={theme.onPrimary} />}>
            Log
          </Button>
        }
      />
      {entries.length > 0 ? (
        <View className="gap-3 border-b border-outline-variant" style={{ paddingTop: 12, paddingBottom: 12 }}>
          <View style={{ paddingHorizontal: 16 }}>
            <TextField
              label="Search by symbol"
              value={query}
              onChangeText={(t) => {
                setQuery(t);
                setLimit(PAGE);
              }}
              placeholder="INFY, NIFTYBEES…"
              autoCapitalize="characters"
              leadingIcon={<Search size={16} color={theme.onSurfaceVariant} />}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
            {LOG_FILTERS.map((f) => (
              <Chip
                key={f.value}
                label={f.label}
                selected={filter === f.value}
                onPress={() => {
                  setFilter(f.value);
                  setLimit(PAGE);
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {notice ? <InlineAlert tone="error">{notice}</InlineAlert> : null}
        {sheet.kind === "edit" && editing.error ? (
          <InlineAlert tone="error">{`Could not open the ${sheet.symbol} entry: ${editing.error.message}`}</InlineAlert>
        ) : null}
        {body()}
      </ScrollView>

      {sheet.kind === "new" ? (
        <AddInvestmentSheet
          visible
          accounts={accounts ?? []}
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={async (input) => {
            await createInvestmentLog(input);
            showToast("Investment logged");
          }}
        />
      ) : null}

      {sheet.kind === "edit" && editing.data ? (
        <AddInvestmentSheet
          key={sheet.id}
          visible
          accounts={accounts ?? []}
          editing={toInput(editing.data)}
          onClose={() => setSheet({ kind: "closed" })}
          onSubmit={async (input) => {
            await updateInvestmentLog({ id: sheet.id, data: input });
            showToast("Investment updated");
          }}
          onDelete={() => setPendingDelete({ id: sheet.id, symbol: sheet.symbol })}
        />
      ) : null}

      <Dialog
        visible={pendingDelete !== null}
        title={`Delete this ${pendingDelete?.symbol ?? ""} entry?`}
        description="Holdings, returns and tax reports are recalculated without it. This cannot be undone."
        confirmLabel="Delete entry"
        cancelLabel="Keep it"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </SafeAreaView>
  );
}
