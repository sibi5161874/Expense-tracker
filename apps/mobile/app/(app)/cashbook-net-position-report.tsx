import { useMemo } from "react";
import { router } from "expo-router";
import { useAllCashbook } from "@/hooks/useCashbook";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle, signTone, type ReportRowData } from "@/components/reports/ReportKit";
import { buildCashbookPeople, cashbookTotals, type CashbookPerson } from "@/lib/cashbookPeople";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { formatShortDate } from "@/lib/cashflowReports";

function personDetail(person: CashbookPerson): string {
  if (person.overdue && person.dueDate) return `Overdue since ${formatShortDate(person.dueDate)}`;
  if (person.dueDate) return `Due ${formatShortDate(person.dueDate)}`;
  return `Last entry ${formatShortDate(person.lastDate)} · ${person.entryCount} ${person.entryCount === 1 ? "entry" : "entries"}`;
}

export default function CashbookNetPositionReportScreen() {
  const money = useMoneyFormatter();
  const { data, isLoading, error, refetch } = useAllCashbook();
  const people = useMemo(() => buildCashbookPeople(data ?? [], isoDaysAgo(0)), [data]);
  const totals = cashbookTotals(people);
  const owesYou = people.filter((p) => p.net > 0);
  const youOwe = people.filter((p) => p.net < 0);
  const overdue = people.filter((p) => p.overdue).length;

  const toRow = (p: CashbookPerson): ReportRowData => ({
    key: p.name,
    label: p.name,
    detail: personDetail(p),
    value: money(Math.abs(p.net)),
    valueTone: p.overdue ? "warning" : signTone(p.net),
  });

  const sheets = useMemo(
    () => [
      {
        name: "Cashbook net position",
        headers: ["Person", "Net (INR, + they owe you)", "Due date", "Overdue", "Last entry"],
        rows: people.map((p) => ({ Person: p.name, "Net (INR, + they owe you)": p.net, "Due date": p.dueDate ?? "", Overdue: p.overdue ? "Yes" : "No", "Last entry": p.lastDate })),
      },
    ],
    [people]
  );

  return (
    <ReportScaffold
      title="Cashbook net position"
      scope="What each person still owes after every payment and repayment."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={people.length === 0}
      emptyTitle="No cashbook entries"
      emptyDescription="Record money you lend or borrow and the balances show up here."
      emptyAction={{ label: "Open cashbook", onPress: () => router.push("/cashbook") }}
    >
      <ReportHero
        eyebrow={overdue > 0 ? `${overdue} overdue` : "Net position"}
        value={`${totals.net > 0 ? "+" : ""}${money(totals.net)}`}
        caption={totals.net >= 0 ? "Owed to you overall" : "You owe overall"}
        stats={[
          { label: "Receivable", value: money(totals.receivable, true), tone: "positive" },
          { label: "Payable", value: money(totals.payable, true), tone: totals.payable > 0 ? "negative" : "default" },
          { label: "People", value: String(people.length) },
        ]}
      />
      {owesYou.length > 0 ? (
        <>
          <ReportSectionTitle>{`Owe you (${owesYou.length})`}</ReportSectionTitle>
          <ReportList rows={owesYou.map(toRow)} />
        </>
      ) : null}
      {youOwe.length > 0 ? (
        <>
          <ReportSectionTitle>{`You owe (${youOwe.length})`}</ReportSectionTitle>
          <ReportList rows={youOwe.map(toRow)} />
        </>
      ) : null}
    </ReportScaffold>
  );
}
