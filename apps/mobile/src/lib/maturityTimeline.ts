export type MaturityKind = "FD" | "RD" | "NSC" | "Premium";

export interface MaturityEvent {
  id: string;
  kind: MaturityKind;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
}

export interface MaturitySources {
  fds: Array<{ id: string; bank: string; maturity_date: string; maturity_value: number; withdrawn: boolean }>;
  rds: Array<{ id: string; bank: string; maturity_date: string; maturity_value: number }>;
  nscs: Array<{ id: string; certificate_number: string; maturity_date: string; maturity_value: number }>;
  policies: Array<{ id: string; insurer: string; policy_type: string; premium_due_date: string; premium_amount: number }>;
}

export const DUE_SOON_DAYS = 30;

/** Whole days from `fromIso` to `toIso`, both YYYY-MM-DD, without local-timezone drift. */
export function daysBetween(fromIso: string, toIso: string): number {
  const toUtc = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(toIso) - toUtc(fromIso)) / 86_400_000);
}

/** Every dated money event, soonest first. Withdrawn FDs are left out. */
export function buildMaturityEvents(sources: MaturitySources): MaturityEvent[] {
  const events: MaturityEvent[] = [
    ...sources.fds.filter((fd) => !fd.withdrawn).map((fd) => ({ id: `fd-${fd.id}`, kind: "FD" as const, title: fd.bank, date: fd.maturity_date, amount: fd.maturity_value })),
    ...sources.rds.map((rd) => ({ id: `rd-${rd.id}`, kind: "RD" as const, title: rd.bank, date: rd.maturity_date, amount: rd.maturity_value })),
    ...sources.nscs.map((n) => ({ id: `nsc-${n.id}`, kind: "NSC" as const, title: `NSC ••${n.certificate_number.slice(-4)}`, date: n.maturity_date, amount: n.maturity_value })),
    ...sources.policies.map((p) => ({ id: `pol-${p.id}`, kind: "Premium" as const, title: `${p.insurer} · ${p.policy_type}`, date: p.premium_due_date, amount: p.premium_amount })),
  ];
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export interface MaturityGroup {
  key: string;
  label: string;
  events: MaturityEvent[];
}

/** Past items first ("Overdue" for premiums, "Matured" for deposits), then one group per month. */
export function groupMaturityEvents(events: MaturityEvent[], todayIso: string, monthLabel: (key: string) => string): MaturityGroup[] {
  const past = events.filter((e) => e.date < todayIso);
  const upcoming = events.filter((e) => e.date >= todayIso);
  const groups: MaturityGroup[] = [];
  if (past.length > 0) groups.push({ key: "past", label: "Past due or matured", events: past });
  const byMonth = new Map<string, MaturityEvent[]>();
  for (const e of upcoming) {
    const key = e.date.slice(0, 7);
    byMonth.set(key, [...(byMonth.get(key) ?? []), e]);
  }
  for (const [key, list] of byMonth) groups.push({ key, label: monthLabel(key), events: list });
  return groups;
}

export function dueSoon(events: MaturityEvent[], todayIso: string): MaturityEvent[] {
  return events.filter((e) => {
    const days = daysBetween(todayIso, e.date);
    return days >= 0 && days <= DUE_SOON_DAYS;
  });
}
