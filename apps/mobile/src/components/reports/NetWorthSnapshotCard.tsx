import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { buildSnapshotFromBreakdown, canAddSnapshotThisMonth, type NetWorthBreakdown } from "@repo/shared/logic";
import { formatDisplayDate, formatMonth, todayIso } from "@repo/shared/utils";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { InlineAlert } from "@/components/common/InlineAlert";
import { Skeleton } from "@/components/common/Skeleton";
import { ReportCard } from "@/components/reports/ReportKit";
import { useToast } from "@/contexts/ToastContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useNetWorthSnapshots } from "@/hooks/useNetWorthSnapshots";

/**
 * Freezes today's net worth as a dated snapshot — the history the dashboard's "Portfolio vs
 * Nifty 50" chart compares against. Mirrors web's NetWorthSnapshotHistory take-snapshot action,
 * including the free tier's per-month limit.
 */
export function NetWorthSnapshotCard({ breakdown }: { breakdown: NetWorthBreakdown }) {
  const money = useMoneyFormatter();
  const { showToast } = useToast();
  const { tier } = useEntitlements();
  const { data: snapshots, isLoading, takeSnapshot, isTakingSnapshot } = useNetWorthSnapshots();
  const [error, setError] = useState<string | null>(null);

  const today = todayIso();
  const list = snapshots ?? [];
  const latest = list[list.length - 1];
  const takenToday = latest?.snapshot_date === today;
  const thisMonth = formatMonth(new Date());
  const snapshotsThisMonth = list.filter((s) => s.snapshot_date.startsWith(thisMonth)).length;
  const withinLimit = takenToday || canAddSnapshotThisMonth(snapshotsThisMonth, tier);

  async function handleTakeSnapshot() {
    setError(null);
    try {
      await takeSnapshot(buildSnapshotFromBreakdown(breakdown, today));
      showToast(`Snapshot saved for ${formatDisplayDate(today)}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "the server rejected it";
      setError(`Could not save the snapshot: ${reason}`);
    }
  }

  if (isLoading) {
    return (
      <ReportCard title="Snapshots">
        <Skeleton className="h-5 w-56 rounded-md" />
        <Skeleton className="h-11 w-full rounded-full" />
      </ReportCard>
    );
  }

  const summary = latest
    ? `Last saved ${formatDisplayDate(latest.snapshot_date)} at ${money(latest.net_worth)}. ${list.length} saved in total.`
    : "Save today's net worth to start a history. Growth and the Nifty 50 comparison are measured from your first snapshot.";

  return (
    <ReportCard title="Snapshots">
      <AppText variant="bodyMd" className="text-on-surface-variant">{summary}</AppText>
      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
      {withinLimit ? (
        <Button onPress={handleTakeSnapshot} loading={isTakingSnapshot} disabled={isTakingSnapshot}>
          {takenToday ? "Update today's snapshot" : "Take snapshot"}
        </Button>
      ) : (
        <View className="gap-3">
          <AppText variant="bodyMd" className="text-on-surface-variant">
            {`You've used this month's ${snapshotsThisMonth} free snapshots. Pro has no monthly limit.`}
          </AppText>
          <Button variant="outline" onPress={() => router.push("/billing")}>
            See Pro plans
          </Button>
        </View>
      )}
    </ReportCard>
  );
}
