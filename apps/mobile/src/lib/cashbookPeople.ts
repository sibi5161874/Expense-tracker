export interface CashbookEntryLike {
  id: string;
  date: string;
  counterparty: string;
  flow: "Gave" | "Received";
  amount: number;
  due_date: string | null;
}

export interface CashbookPerson {
  name: string;
  /** Positive: they owe you. Negative: you owe them. */
  net: number;
  lastDate: string;
  /** Earliest due date on money you gave, shown only while they still owe you. */
  dueDate: string | null;
  overdue: boolean;
  entryCount: number;
}

export interface CashbookTotals {
  receivable: number;
  payable: number;
  net: number;
}

/** Rounds away float dust (0.1 + 0.2) so a repaid balance reads as settled. */
function roundPaise(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Groups entries by person (case- and space-insensitive) and computes what each still owes.
 * People with an overdue balance come first, then the largest balances, and settled people last. */
export function buildCashbookPeople(entries: CashbookEntryLike[], todayIso: string): CashbookPerson[] {
  const byKey = new Map<string, { name: string; given: number; received: number; lastDate: string; dues: string[]; count: number }>();
  for (const entry of entries) {
    const key = entry.counterparty.trim().toLowerCase();
    const existing = byKey.get(key) ?? { name: entry.counterparty.trim(), given: 0, received: 0, lastDate: entry.date, dues: [], count: 0 };
    if (entry.flow === "Gave") {
      existing.given += entry.amount;
      if (entry.due_date) existing.dues.push(entry.due_date);
    } else {
      existing.received += entry.amount;
    }
    if (entry.date > existing.lastDate) existing.lastDate = entry.date;
    existing.count += 1;
    byKey.set(key, existing);
  }

  const people = [...byKey.values()].map((p): CashbookPerson => {
    const net = roundPaise(p.given - p.received);
    const dueDate = net > 0 && p.dues.length > 0 ? [...p.dues].sort()[0]! : null;
    return {
      name: p.name,
      net,
      lastDate: p.lastDate,
      dueDate,
      overdue: dueDate !== null && dueDate < todayIso,
      entryCount: p.count,
    };
  });

  return people.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    const aSettled = a.net === 0;
    const bSettled = b.net === 0;
    if (aSettled !== bSettled) return aSettled ? 1 : -1;
    return Math.abs(b.net) - Math.abs(a.net);
  });
}

/** Receivable and payable are what people still owe, not lifetime money given or received. */
export function cashbookTotals(people: CashbookPerson[]): CashbookTotals {
  const receivable = people.reduce((sum, p) => (p.net > 0 ? sum + p.net : sum), 0);
  const payable = people.reduce((sum, p) => (p.net < 0 ? sum - p.net : sum), 0);
  return { receivable, payable, net: receivable - payable };
}

/** Initials for the avatar tile: "Rohan Kulkarni" → "RK", "meera" → "ME". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[words.length - 1]![0]}`.toUpperCase();
}
