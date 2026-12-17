import { useMemo, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useNetWorthSnapshots } from "@/hooks/useNetWorthSnapshots";
import { useBenchmarkHistory, type BenchmarkRange } from "@/hooks/useBenchmarkHistory";
import { buildBenchmarkSeries, type BenchmarkPoint } from "@repo/shared/logic";
import { formatDisplayDate } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Skeleton } from "@/components/common/Skeleton";
import { ProBlurredPreview } from "@/components/shared/ProGate";
import { benchmarkReturns, formatSignedPct } from "@/lib/portfolioView";
import { useTheme } from "@/theme/ThemeProvider";

// Static, no network: the blurred stand-in shown to free-tier users.
const PLACEHOLDER_SERIES: BenchmarkPoint[] = Array.from({ length: 24 }, (_, i) => ({
  date: String(i),
  netWorth: 1_000_000 + i * 8_000 + i * i * 150,
  benchmark: 1_000_000 + i * 6_500 + Math.sin(i / 3) * 4_000,
}));

const NIFTY_TICKER = "^NSEI";
const CHART_HEIGHT = 120;
const MAX_POINTS = 60;

const RANGE_OPTIONS = [
  { value: "1mo", label: "1M" },
  { value: "3mo", label: "3M" },
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
];
const RANGE_LABEL: Record<BenchmarkRange, string> = { "1mo": "1M", "3mo": "3M", "6mo": "6M", "1y": "1Y" };

function downsample(series: BenchmarkPoint[]): BenchmarkPoint[] {
  if (series.length <= MAX_POINTS) return series;
  const step = (series.length - 1) / (MAX_POINTS - 1);
  return Array.from({ length: MAX_POINTS }, (_, i) => series[Math.round(i * step)]!);
}

function linePath(values: number[], width: number, min: number, max: number): string {
  const span = max - min || 1;
  const stepX = values.length > 1 ? width / (values.length - 1) : 0;
  return values
    .map((value, i) => {
      const x = i * stepX;
      const y = 6 + (1 - (value - min) / span) * (CHART_HEIGHT - 12);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

/** Stitch comparison chart: solid emerald for the user, dashed lavender for Nifty (rebased to
 * the user's starting value by buildBenchmarkSeries), end dot on the user's line. */
function BenchmarkLines({ series }: { series: BenchmarkPoint[] }) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const sampled = downsample(series);
  const all = sampled.flatMap((p) => [p.netWorth, p.benchmark]);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const youPath = width > 0 ? linePath(sampled.map((p) => p.netWorth), width - 6, min, max) : "";
  const niftyPath = width > 0 ? linePath(sampled.map((p) => p.benchmark), width - 6, min, max) : "";
  const last = sampled[sampled.length - 1]!;
  const lastY = 6 + (1 - (last.netWorth - min) / (max - min || 1)) * (CHART_HEIGHT - 12);

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: CHART_HEIGHT }}
      className="border-b border-outline-variant"
      accessibilityLabel="Your net worth compared with Nifty 50"
    >
      {width > 0 ? (
        <Svg width={width} height={CHART_HEIGHT}>
          <Path d={niftyPath} stroke={theme.lavenderTint} strokeWidth={2} strokeDasharray="6 5" fill="none" strokeLinecap="round" />
          <Path d={youPath} stroke={theme.primary} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={width - 6} cy={lastY} r={4} fill={theme.primary} />
        </Svg>
      ) : null}
    </View>
  );
}

function ReturnsLegend({ series, range }: { series: BenchmarkPoint[]; range: BenchmarkRange }) {
  const returns = benchmarkReturns(series);
  if (!returns) return null;
  const gap = returns.you - returns.benchmark;
  const verdict = gap >= 0 ? "Outperforming" : "Trailing";
  return (
    <View className="flex-row items-start justify-between gap-3">
      <View className="flex-1 gap-0.5">
        <AppText variant="titleMd" accessibilityRole="header">Portfolio vs Nifty 50</AppText>
        <AppText variant="bodyMd" className="text-on-surface-variant">
          {`${verdict} the index by `}
          <AppText variant="monoSm" className={gap >= 0 ? "text-primary" : "text-destructive"}>
            {formatSignedPct(gap)}
          </AppText>
          {` (${RANGE_LABEL[range]})`}
        </AppText>
      </View>
      <View className="items-end gap-1">
        <AppText variant="monoSm" className="text-primary">{`You ${formatSignedPct(returns.you)}`}</AppText>
        <AppText variant="monoSm" className="text-on-surface-variant">{`Nifty ${formatSignedPct(returns.benchmark)}`}</AppText>
      </View>
    </View>
  );
}

function Shell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
      {children}
      {footer}
    </View>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View className="gap-1.5">
      <AppText variant="titleMd" accessibilityRole="header">Portfolio vs Nifty 50</AppText>
      <View className="mt-2 items-center gap-2 rounded-nested bg-surface-container-low px-4 py-5">
        <AppText variant="labelLg" className="text-center">{title}</AppText>
        <AppText variant="bodyMd" className="text-center text-on-surface-variant">{body}</AppText>
        {action}
      </View>
    </View>
  );
}

function LiveBenchmarkChart({ footer }: { footer?: ReactNode }) {
  const [range, setRange] = useState<BenchmarkRange>("1y");
  const { data: snapshots, isLoading: snapshotsLoading } = useNetWorthSnapshots();
  const { data: history, isLoading: historyLoading, error, refetch } = useBenchmarkHistory(NIFTY_TICKER, range);
  const series = useMemo(() => buildBenchmarkSeries(snapshots ?? [], history ?? []), [snapshots, history]);
  const rangePicker = <SegmentedControl size="sm" options={RANGE_OPTIONS} value={range} onChange={(v) => setRange(v as BenchmarkRange)} />;

  if (snapshotsLoading || historyLoading) {
    return (
      <Shell footer={footer}>
        <Skeleton className="h-5 w-48 rounded-md" />
        <Skeleton className="h-[120px] w-full rounded-nested" />
      </Shell>
    );
  }
  if (error) {
    return (
      <Shell footer={footer}>
        <Notice
          title="Nifty 50 prices are unavailable"
          body="The price service did not respond. Your holdings below are unaffected."
          action={<Button size="sm" variant="outline" onPress={() => refetch()}>Try again</Button>}
        />
      </Shell>
    );
  }
  if ((snapshots ?? []).length === 0) {
    return (
      <Shell footer={footer}>
        <Notice
          title="No net worth snapshots yet"
          body="The comparison starts from your first snapshot. Open Net worth and tap Take snapshot to begin."
          action={<Button size="sm" onPress={() => router.push("/net-worth-report")}>Open Net worth</Button>}
        />
      </Shell>
    );
  }
  if (series.length < 2) {
    const firstSnapshotDate = snapshots?.[0]?.snapshot_date;
    const body = firstSnapshotDate
      ? `The comparison starts at your first snapshot (${formatDisplayDate(firstSnapshotDate)}) and needs at least two market days after it. Nifty 50 trades Monday to Friday.`
      : "Pick a longer range or check back after a few market days.";
    return (
      <Shell footer={footer}>
        <Notice title="Not enough history yet" body={body} />
        {rangePicker}
      </Shell>
    );
  }
  return (
    <Shell footer={footer}>
      <ReturnsLegend series={series} range={range} />
      <BenchmarkLines series={series} />
      {rangePicker}
    </Shell>
  );
}

function BenchmarkPlaceholder({ footer }: { footer?: ReactNode }) {
  return (
    <Shell footer={footer}>
      <ReturnsLegend series={PLACEHOLDER_SERIES} range="1y" />
      <BenchmarkLines series={PLACEHOLDER_SERIES} />
    </Shell>
  );
}

/** Mirrors apps/web/src/components/dashboard/PortfolioBenchmarkChart.tsx. `footer` holds the
 * passive-income and tax-loss chips that sit inside the same Stitch card. */
export function PortfolioBenchmarkChart({ footer }: { footer?: ReactNode }) {
  const { hasFeature } = useEntitlements();
  return (
    <ProBlurredPreview
      feature="livePriceRefresh"
      title="Portfolio vs Nifty 50"
      description="Compare your net worth growth with the market over 1 month to 1 year."
      onUpgradePress={() => router.push("/billing")}
    >
      {hasFeature("livePriceRefresh") ? <LiveBenchmarkChart footer={footer} /> : <BenchmarkPlaceholder footer={footer} />}
    </ProBlurredPreview>
  );
}
