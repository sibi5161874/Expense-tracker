import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { TrendingUp, TrendingDown } from "lucide-react-native";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useNetWorthSnapshots } from "@/hooks/useNetWorthSnapshots";
import { filterSnapshotsByRange, calculateSnapshotGrowthPct, type NetWorthHistoryRange } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { DashboardCard } from "@/components/dashboard/DashboardCard";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { ProBlurredPreview } from "@/components/shared/ProGate";
import { AreaLineChart } from "@/components/charts/AreaLineChart";
import { useTheme } from "@/theme/ThemeProvider";

const RANGE_OPTIONS = [
  { value: "1M", label: "1M" },
  { value: "3M", label: "3M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
  { value: "All", label: "All" },
];

const PLACEHOLDER_DATA = Array.from({ length: 12 }, (_, i) => ({
  label: `M${i + 1}`,
  value: 1_000_000 + i * 22_000 + Math.sin(i / 3) * 35_000,
}));

function LiveHistoricalChart() {
  const { theme } = useTheme();
  const [range, setRange] = useState<NetWorthHistoryRange>("1Y");
  const { data: snapshots } = useNetWorthSnapshots();

  const filtered = useMemo(() => filterSnapshotsByRange(snapshots ?? [], range), [snapshots, range]);
  const currentNetWorth = filtered.length > 0 ? filtered[filtered.length - 1]!.net_worth : null;
  const firstNetWorth = filtered.length > 0 ? filtered[0]!.net_worth : null;
  const pctChange = currentNetWorth !== null ? calculateSnapshotGrowthPct(currentNetWorth, firstNetWorth) : null;

  const snapshotCount = (snapshots ?? []).length;

  return (
    <DashboardCard title="Net worth history" subtitle="From your saved snapshots">
      <SegmentedControl size="sm" options={RANGE_OPTIONS} value={range} onChange={(v) => setRange(v as NetWorthHistoryRange)} />
      {snapshotCount === 0 ? (
        <HistoryNote text="Snapshots are saved as you use KashMap. Your trend line starts after the second one." />
      ) : null}
      {snapshotCount > 0 && filtered.length < 2 ? (
        <HistoryNote text="Not enough snapshots in this range for a trend yet. Try a longer range." />
      ) : null}
      {filtered.length >= 2 ? (
        <>
          <View className="flex-row items-center gap-3">
            <AmountText value={currentNetWorth ?? 0} colorBySign={false} variant="displayMd" className="text-on-surface" />
            {pctChange !== null ? (
              <View
                className="flex-row items-center gap-1 rounded-full px-2 py-0.5"
                style={{ backgroundColor: pctChange >= 0 ? theme.primaryContainer : theme.destructiveSubtle }}
              >
                {pctChange >= 0 ? (
                  <TrendingUp size={12} color={theme.onPrimaryContainer} />
                ) : (
                  <TrendingDown size={12} color={theme.destructive} />
                )}
                <AppText
                  variant="monoSm"
                  style={{ color: pctChange >= 0 ? theme.onPrimaryContainer : theme.destructive }}
                >
                  {`${Math.abs(pctChange)}%`}
                </AppText>
              </View>
            ) : null}
          </View>
          <AreaLineChart
            data={filtered.map((s) => ({ label: s.snapshot_date, value: s.net_worth }))}
            height={160}
          />
        </>
      ) : null}
    </DashboardCard>
  );
}

function HistoryNote({ text }: { text: string }) {
  return (
    <View className="rounded-nested bg-surface-container-low px-4 py-5">
      <AppText variant="bodyMd" className="text-center text-on-surface-variant">
        {text}
      </AppText>
    </View>
  );
}

function HistoricalChartPlaceholder() {
  return (
    <DashboardCard title="Net worth history" subtitle="Sample trend">
      <SegmentedControl size="sm" options={RANGE_OPTIONS} value="1Y" onChange={() => undefined} />
      <AppText variant="displayMd">₹14,00,000</AppText>
      <AreaLineChart data={PLACEHOLDER_DATA} height={160} />
    </DashboardCard>
  );
}

export function HistoricalNetWorthChart() {
  const { hasFeature } = useEntitlements();

  function goToUpgrade() {
    router.push("/billing");
  }

  return (
    <ProBlurredPreview
      feature="historicalCharts"
      title="Net worth history"
      description="See your net worth trend over any time range, from 1 month to all-time."
      onUpgradePress={goToUpgrade}
    >
      {hasFeature("historicalCharts") ? <LiveHistoricalChart /> : <HistoricalChartPlaceholder />}
    </ProBlurredPreview>
  );
}
