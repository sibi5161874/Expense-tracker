import { Fragment, useMemo } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useFixedDeposits, useLoanLiabilities, useNscCertificates, useRecurringDeposits } from "@/hooks/useAssets";
import { useInsurancePolicies } from "@/hooks/useInsurancePolicies";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle, type Tone } from "@/components/reports/ReportKit";
import { formatShortDate, monthLabel } from "@/lib/cashflowReports";
import { buildMaturityEvents, daysBetween, dueSoon, groupMaturityEvents, type MaturityEvent } from "@/lib/maturityTimeline";
import { isoDaysAgo } from "@/lib/transactionSheet";

const KIND_LABEL: Record<MaturityEvent["kind"], string> = { FD: "Fixed deposit matures", RD: "Recurring deposit matures", NSC: "NSC matures", Premium: "Premium due" };

function whenLabel(days: number, kind: MaturityEvent["kind"]): string {
  if (days < 0) return kind === "Premium" ? `${Math.abs(days)} days overdue` : `Matured ${Math.abs(days)} days ago`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

function eventTone(days: number, kind: MaturityEvent["kind"]): Tone {
  if (days < 0 && kind === "Premium") return "negative";
  if (days <= 30) return "warning";
  return kind === "Premium" ? "default" : "positive";
}

export default function AssetMaturityCalendarReportScreen() {
  const money = useMoneyFormatter();
  const queryClient = useQueryClient();
  const today = isoDaysAgo(0);
  const fds = useFixedDeposits();
  const rds = useRecurringDeposits();
  const nscs = useNscCertificates();
  const policies = useInsurancePolicies();
  const loans = useLoanLiabilities();

  const events = useMemo(
    () => buildMaturityEvents({ fds: fds.data ?? [], rds: rds.data ?? [], nscs: nscs.data ?? [], policies: policies.data ?? [] }),
    [fds.data, rds.data, nscs.data, policies.data]
  );
  const groups = groupMaturityEvents(events, today, (key) => monthLabel(key, true));
  const soon = dueSoon(events, today);
  const next = events.find((e) => e.date >= today);
  const maturing12m = events.filter((e) => e.kind !== "Premium" && e.date >= today && daysBetween(today, e.date) <= 365).reduce((sum, e) => sum + e.amount, 0);
  const premiums12m = events.filter((e) => e.kind === "Premium" && e.date >= today && daysBetween(today, e.date) <= 365).reduce((sum, e) => sum + e.amount, 0);
  const openLoans = (loans.data ?? []).filter((l) => Number(l.outstanding) > 0);

  const sheets = useMemo(
    () => [
      { name: "Calendar", headers: ["Date", "Type", "Item", "Amount (INR)"], rows: events.map((e) => ({ Date: e.date, Type: KIND_LABEL[e.kind], Item: e.title, "Amount (INR)": e.amount })) },
      { name: "Open loans", headers: ["Lender", "Outstanding (INR)", "Months left"], rows: openLoans.map((l) => ({ Lender: l.lender, "Outstanding (INR)": Number(l.outstanding), "Months left": l.months_left ?? "" })) },
    ],
    [events, openLoans]
  );

  return (
    <ReportScaffold
      title="Maturity calendar"
      scope="Deposit maturities and insurance premiums by date."
      exportTitle="Asset maturity calendar"
      sheets={sheets}
      isLoading={fds.isLoading || rds.isLoading || nscs.isLoading || policies.isLoading || loans.isLoading}
      error={fds.error ?? rds.error ?? nscs.error ?? policies.error ?? loans.error}
      onRefresh={() => void queryClient.invalidateQueries()}
      isEmpty={events.length === 0 && openLoans.length === 0}
      emptyTitle="Nothing dated yet"
      emptyDescription="Add a fixed deposit, recurring deposit, NSC or insurance policy to see its dates here."
      emptyAction={{ label: "Add an asset", onPress: () => router.push("/assets") }}
    >
      <ReportHero
        eyebrow={soon.length > 0 ? `${soon.length} due in 30 days` : "Next 12 months"}
        value={next ? `${whenLabel(daysBetween(today, next.date), next.kind)}` : "Nothing upcoming"}
        caption={next ? `${next.title} · ${KIND_LABEL[next.kind].toLowerCase()} · ${money(next.amount)}` : "No future maturities or premiums"}
        stats={[
          { label: "Maturing (12m)", value: money(maturing12m, true), tone: "positive" },
          { label: "Premiums (12m)", value: money(premiums12m, true), tone: premiums12m > 0 ? "negative" : "default" },
          { label: "Open loans", value: String(openLoans.length) },
        ]}
      />
      {groups.map((group) => (
        <Fragment key={group.key}>
          <ReportSectionTitle>{group.label}</ReportSectionTitle>
          <ReportList
            rows={group.events.map((e) => {
              const days = daysBetween(today, e.date);
              return {
                key: e.id,
                label: e.title,
                detail: `${KIND_LABEL[e.kind]} · ${formatShortDate(e.date)}`,
                value: money(e.amount),
                valueTone: eventTone(days, e.kind),
                valueDetail: whenLabel(days, e.kind),
              };
            })}
          />
        </Fragment>
      ))}
      {openLoans.length > 0 ? (
        <>
          <ReportSectionTitle>Open loans</ReportSectionTitle>
          <ReportList
            rows={openLoans.map((l) => ({
              key: l.id,
              label: l.lender,
              detail: l.months_left != null ? `${l.months_left} months left` : "No end date recorded",
              value: money(Number(l.outstanding)),
              valueTone: "negative" as const,
            }))}
          />
        </>
      ) : null}
    </ReportScaffold>
  );
}
