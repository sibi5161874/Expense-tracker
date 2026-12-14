import { useMemo } from "react";
import { router } from "expo-router";
import { useTransactionsInRange } from "@/hooks/useReportsData";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, signTone } from "@/components/reports/ReportKit";
import { accountFlow, lastMonthKeys, monthLabel, nextMonthStart } from "@/lib/cashflowReports";
import { isoDaysAgo } from "@/lib/transactionSheet";

const MONTHS_BACK = 3;

function signed(money: (n: number, compact?: boolean) => string, value: number, compact = false): string {
  return `${value > 0 ? "+" : ""}${money(value, compact)}`;
}

export default function AccountFlowReportScreen() {
  const money = useMoneyFormatter();
  const today = isoDaysAgo(0);
  const keys = lastMonthKeys(MONTHS_BACK, today);
  const { data, isLoading, error, refetch } = useTransactionsInRange(`${keys[0]}-01`, nextMonthStart(today));
  const rows = useMemo(() => accountFlow(data ?? []), [data]);
  const totalIn = rows.reduce((sum, r) => sum + r.in, 0);
  const totalOut = rows.reduce((sum, r) => sum + r.out, 0);
  const range = `${monthLabel(keys[0]!, true)} – ${monthLabel(keys[keys.length - 1]!, true)}`;

  const sheets = useMemo(
    () => [
      {
        name: "Account flow",
        headers: ["Account", "In (INR)", "Out (INR)", "Net (INR)"],
        rows: rows.map((r) => ({ Account: r.name, "In (INR)": r.in, "Out (INR)": r.out, "Net (INR)": r.net })),
      },
    ],
    [rows]
  );

  return (
    <ReportScaffold
      title="Account flow"
      scope={`Money in and out of each account, ${range}. Transfers count on both sides.`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={rows.length === 0}
      emptyTitle="No account movement yet"
      emptyDescription="Transactions from the last three months are grouped by account here."
      emptyAction={{ label: "Add transaction", onPress: () => router.push("/transactions") }}
    >
      <ReportHero
        eyebrow={`Last ${MONTHS_BACK} months`}
        value={signed(money, totalIn - totalOut)}
        caption="Net flow across all accounts"
        stats={[
          { label: "In", value: money(totalIn, true), tone: "positive" },
          { label: "Out", value: money(totalOut, true), tone: "negative" },
          { label: "Accounts", value: String(rows.length) },
        ]}
      />
      <ReportList
        rows={rows.map((r) => ({
          key: r.id,
          label: r.name,
          detail: `In ${money(r.in, true)} · Out ${money(r.out, true)}`,
          value: signed(money, r.net),
          valueTone: signTone(r.net),
        }))}
      />
    </ReportScaffold>
  );
}
