import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Plus } from "lucide-react-native";
import type { CashbookEntry } from "@repo/shared/types";
import type { CashbookInput } from "@repo/shared/schemas";
import { useAllCashbook, useCashbook } from "@/hooks/useCashbook";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { useAccounts } from "@/hooks/useAccounts";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { Button } from "@/components/common/Button";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { Skeleton, SkeletonList } from "@/components/common/Skeleton";
import { AddCashbookSheet } from "@/components/cashbook/AddCashbookSheet";
import { CashbookPersonSheet, balanceClass } from "@/components/cashbook/CashbookPersonSheet";
import { buildCashbookPeople, cashbookTotals, initials, type CashbookPerson } from "@/lib/cashbookPeople";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type SheetState =
  | { mode: "closed" }
  | { mode: "person"; name: string }
  | { mode: "add"; initial?: Partial<CashbookInput> }
  | { mode: "edit"; entry: CashbookEntry };

interface StatusStyle {
  label: string;
  bg: string;
  fg: string;
}

function personStatus(net: number, theme: ResolvedTheme): StatusStyle {
  if (net > 0) return { label: "Owes you", bg: theme.primaryContainer, fg: theme.onPrimaryContainer };
  if (net < 0) return { label: "You owe", bg: theme.destructiveSubtle, fg: theme.destructive };
  return { label: "Settled", bg: theme.surfaceContainer, fg: theme.onSurfaceVariant };
}

function formatShortDay(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function signedMoney(net: number, money: (n: number) => string): string {
  if (net > 0) return `+${money(net)}`;
  if (net < 0) return `-${money(Math.abs(net))}`;
  return money(0);
}

function PersonRow({ person, showDivider, onPress }: { person: CashbookPerson; showDivider: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const status = personStatus(person.net, theme);
  const showDue = person.overdue && person.dueDate;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${person.name}, ${status.label}${person.net === 0 ? "" : ` ${money(Math.abs(person.net))}`}${person.overdue ? ", overdue" : ""}`}
      className="min-h-[72px] flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-container-low"
      style={{ borderTopWidth: showDivider ? 1 : 0, borderTopColor: theme.outlineVariant }}
    >
      <View className="size-10 items-center justify-center rounded-full" style={{ backgroundColor: status.bg }}>
        <AppText variant="labelLg" style={{ color: status.fg }}>
          {initials(person.name)}
        </AppText>
      </View>
      <View className="flex-1 items-start gap-1">
        <View className="flex-row items-center gap-1.5">
          <AppText variant="titleMd" numberOfLines={1}>
            {person.name}
          </AppText>
          {person.overdue ? <AlertTriangle size={16} color={theme.warning} accessibilityLabel="Overdue" /> : null}
        </View>
        <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: status.bg }}>
          <AppText variant="labelMd" style={{ color: status.fg }}>
            {status.label}
          </AppText>
        </View>
      </View>
      <View className="items-end gap-1">
        <AppText variant="monoMd" className={balanceClass(person.net)}>
          {signedMoney(person.net, money)}
        </AppText>
        <AppText variant="monoSm" style={{ color: showDue ? theme.warning : theme.onSurfaceVariant }}>
          {showDue ? `Due ${formatShortDay(person.dueDate!)}` : formatShortDay(person.lastDate)}
        </AppText>
      </View>
    </Pressable>
  );
}

function netHeadline(net: number, money: (n: number) => string): string {
  if (net > 0) return `${money(net)} owed to you`;
  if (net < 0) return `You owe ${money(Math.abs(net))}`;
  return "All settled";
}

export default function CashbookScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const money = useMoneyFormatter();
  const { data: accounts } = useAccounts(true);
  const { data: entries, isLoading, error } = useAllCashbook();
  const { createCashbook, updateCashbook, deleteCashbook } = useCashbook();
  const [sheet, setSheet] = useState<SheetState>({ mode: "closed" });
  const [confirmDelete, setConfirmDelete] = useState<CashbookEntry | null>(null);
  const { refreshing, onRefresh } = usePullToRefresh(() => queryClient.invalidateQueries());

  const allEntries = useMemo(() => entries ?? [], [entries]);
  const people = useMemo(() => buildCashbookPeople(allEntries, isoDaysAgo(0)), [allEntries]);
  const totals = cashbookTotals(people);
  const names = people.map((p) => p.name);

  const openPerson = sheet.mode === "person" ? people.find((p) => p.name === sheet.name) ?? null : null;
  const personEntries = openPerson
    ? allEntries
        .filter((e) => e.counterparty.trim().toLowerCase() === openPerson.name.toLowerCase())
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const editingEntry = sheet.mode === "edit" ? sheet.entry : null;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title="Cashbook"
        actions={
          <Button size="sm" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={() => setSheet({ mode: "add" })}>
            Add entry
          </Button>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {error ? <InlineAlert tone="error">{`Could not load your cashbook: ${error.message}. Pull down to retry.`}</InlineAlert> : null}

        {isLoading ? (
          <View className="gap-4" accessibilityLabel="Loading cashbook">
            <Skeleton className="h-40 w-full rounded-card" />
            <SkeletonList rows={4} />
          </View>
        ) : null}

        {!isLoading && !error && people.length === 0 ? (
          <EmptyState illustration="cashbook" primaryAction={{ onPress: () => setSheet({ mode: "add" }) }} />
        ) : null}

        {people.length > 0 ? (
          <>
            <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
              <View className="gap-1">
                <AppText variant="labelLg" className="text-on-surface-variant">Net position</AppText>
                <AppText variant="headlineLg" className={balanceClass(totals.net)} style={{ fontVariant: ["tabular-nums"] }}>
                  {netHeadline(totals.net, money)}
                </AppText>
              </View>
              <View className="flex-row border-t border-outline-variant" style={{ paddingTop: 16 }}>
                <View className="flex-1 gap-0.5">
                  <AppText variant="labelMd" className="text-on-surface-variant">Receivable</AppText>
                  <AmountText value={totals.receivable} colorBySign={false} variant="monoMd" className={totals.receivable > 0 ? "text-success" : "text-on-surface"} />
                </View>
                <View className="flex-1 gap-0.5 border-l border-outline-variant" style={{ paddingLeft: 16 }}>
                  <AppText variant="labelMd" className="text-on-surface-variant">Payable</AppText>
                  <AmountText value={totals.payable} colorBySign={false} variant="monoMd" className={totals.payable > 0 ? "text-destructive" : "text-on-surface"} />
                </View>
              </View>
            </View>

            <View className="gap-2">
              <View className="flex-row items-baseline justify-between px-1">
                <AppText variant="titleLg" accessibilityRole="header">People</AppText>
                <AppText variant="labelLg" className="text-on-surface-variant">
                  {`${people.length} ${people.length === 1 ? "contact" : "contacts"}`}
                </AppText>
              </View>
              <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
                {people.map((person, index) => (
                  <PersonRow key={person.name} person={person} showDivider={index > 0} onPress={() => setSheet({ mode: "person", name: person.name })} />
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>

      <CashbookPersonSheet
        person={openPerson}
        entries={personEntries}
        onClose={() => setSheet({ mode: "closed" })}
        onSettle={(person) =>
          setSheet({
            mode: "add",
            initial: { counterparty: person.name, flow: person.net > 0 ? "Received" : "Gave", amount: Math.abs(person.net), notes: "Settled up" },
          })
        }
        onAddEntry={(person) => setSheet({ mode: "add", initial: { counterparty: person.name } })}
        onEditEntry={(entry) => setSheet({ mode: "edit", entry })}
      />

      <AddCashbookSheet
        key={editingEntry?.id ?? (sheet.mode === "add" ? `add-${sheet.initial?.counterparty ?? ""}-${sheet.initial?.amount ?? ""}` : "closed")}
        visible={sheet.mode === "add" || sheet.mode === "edit"}
        onClose={() => setSheet({ mode: "closed" })}
        accounts={accounts ?? []}
        people={names}
        initialValues={sheet.mode === "add" ? sheet.initial : undefined}
        editing={
          editingEntry
            ? {
                date: editingEntry.date,
                counterparty: editingEntry.counterparty,
                flow: editingEntry.flow,
                amount: editingEntry.amount,
                due_date: editingEntry.due_date,
                account_used_id: editingEntry.account_used_id,
                notes: editingEntry.notes ?? undefined,
              }
            : undefined
        }
        onSubmit={async (data) => {
          if (editingEntry) {
            await updateCashbook({ id: editingEntry.id, data });
            showToast("Entry updated");
          } else {
            await createCashbook(data);
            showToast("Entry added");
          }
          setSheet({ mode: "person", name: data.counterparty });
        }}
        onDelete={editingEntry ? () => setConfirmDelete(editingEntry) : undefined}
      />

      <Dialog
        visible={confirmDelete !== null}
        title="Delete this entry?"
        description="The entry is removed and balances are recalculated. This cannot be undone."
        confirmLabel="Delete entry"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (confirmDelete) deleteCashbook(confirmDelete.id);
          setConfirmDelete(null);
          setSheet(confirmDelete ? { mode: "person", name: confirmDelete.counterparty.trim() } : { mode: "closed" });
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </SafeAreaView>
  );
}
