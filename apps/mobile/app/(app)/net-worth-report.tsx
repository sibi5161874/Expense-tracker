import { useMemo } from "react";
import { router } from "expo-router";
import type { NetWorthBreakdown } from "@repo/shared/logic";
import { useNetWorth } from "@/hooks/useNetWorth";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { InlineAlert } from "@/components/common/InlineAlert";
import { RingBreakdown } from "@/components/dashboard/RingBreakdown";
import { NetWorthSnapshotCard } from "@/components/reports/NetWorthSnapshotCard";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle } from "@/components/reports/ReportKit";
import { categorySegments } from "@/lib/chartPalette";
import { formatPct } from "@/lib/cashflowReports";
import { useTheme } from "@/theme/ThemeProvider";

type AssetKey = Exclude<keyof NetWorthBreakdown, "liabilitiesTotal" | "netWorth">;

const ASSET_LINES: Array<{ key: AssetKey; label: string }> = [
  { key: "cashAndBankTotal", label: "Cash & bank" },
  { key: "portfolioValue", label: "Investment portfolio" },
  { key: "fixedDepositsTotal", label: "Fixed deposits" },
  { key: "recurringDepositsTotal", label: "Recurring deposits" },
  { key: "epfTotal", label: "EPF" },
  { key: "ppfTotal", label: "PPF" },
  { key: "npsTotal", label: "NPS" },
  { key: "ssyTotal", label: "Sukanya Samriddhi" },
  { key: "nscTotal", label: "NSC" },
  { key: "goldTotal", label: "Gold" },
  { key: "sgbTotal", label: "Sovereign gold bonds" },
  { key: "ulipTotal", label: "ULIPs" },
  { key: "realEstateTotal", label: "Real estate" },
  { key: "vehiclesTotal", label: "Vehicles" },
  { key: "cryptoTotal", label: "Crypto" },
];

export default function NetWorthReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { data, isLoading, error, unconvertedCurrencies } = useNetWorth();

  const lines = useMemo(
    () => (data ? ASSET_LINES.map((line) => ({ ...line, value: data[line.key] })).filter((l) => l.value !== 0).sort((a, b) => b.value - a.value) : []),
    [data]
  );
  const gross = lines.reduce((sum, l) => sum + l.value, 0);
  const liabilities = data?.liabilitiesTotal ?? 0;
  const netWorth = data?.netWorth ?? 0;
  const segments = categorySegments(lines.map((l) => ({ name: l.label, value: l.value })), theme, Infinity);

  const sheets = useMemo(
    () => [
      {
        name: "Net worth statement",
        headers: ["Line", "Amount (INR)"],
        rows: [
          ...lines.map((l) => ({ Line: l.label, "Amount (INR)": l.value })),
          { Line: "Total assets", "Amount (INR)": gross },
          { Line: "Liabilities", "Amount (INR)": -liabilities },
          { Line: "Net worth", "Amount (INR)": netWorth },
        ],
      },
    ],
    [lines, gross, liabilities, netWorth]
  );

  return (
    <ReportScaffold
      title="Net worth"
      scope="Everything you own minus what you owe, valued today."
      exportTitle="Net worth statement"
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      isEmpty={gross === 0 && liabilities === 0}
      emptyTitle="Nothing to value yet"
      emptyDescription="Add an account balance, a holding or an asset and your net worth is worked out here."
      emptyAction={{ label: "Add an asset", onPress: () => router.push("/assets") }}
    >
      <ReportHero
        eyebrow="Today"
        value={money(netWorth)}
        caption="Net worth"
        stats={[
          { label: "Assets", value: money(gross, true), tone: "positive" },
          { label: "Liabilities", value: money(liabilities, true), tone: liabilities > 0 ? "negative" : "default" },
          { label: "Debt ratio", value: gross > 0 ? formatPct((liabilities / gross) * 100, 0) : "—" },
        ]}
      />
      {unconvertedCurrencies.length > 0 ? (
        <InlineAlert tone="warning">{`${unconvertedCurrencies.join(", ")} account balances are not counted until exchange rates load.`}</InlineAlert>
      ) : null}
      {data ? <NetWorthSnapshotCard breakdown={data} /> : null}
      {segments.length > 0 ? (
        <ReportCard title="What it's made of">
          <RingBreakdown segments={segments} center={<AppText variant="monoSm">{money(gross, true)}</AppText>} />
        </ReportCard>
      ) : null}
      <ReportSectionTitle>Statement</ReportSectionTitle>
      <ReportList
        rows={[
          ...lines.map((l) => ({ key: l.key, label: l.label, value: money(l.value), valueDetail: formatPct((l.value / gross) * 100) })),
          { key: "liabilities", label: "Loans & liabilities", value: liabilities > 0 ? `-${money(liabilities)}` : money(0), valueTone: liabilities > 0 ? ("negative" as const) : ("default" as const), onPress: () => router.push("/assets") },
        ]}
      />
    </ReportScaffold>
  );
}
