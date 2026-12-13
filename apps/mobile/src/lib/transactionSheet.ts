function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Local calendar date `days` ago as YYYY-MM-DD (never via toISOString, which shifts IST
 * dates to the previous day before 05:30). */
export function isoDaysAgo(days: number, today: Date = new Date()): string {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return toIso(date);
}

/** Same day `months` later, clamped to the month's last day (31 Jan + 1 → 28/29 Feb). */
export function addMonthsIso(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const targetMonthIndex = m - 1 + months;
  const lastDay = new Date(y, targetMonthIndex + 1, 0).getDate();
  return toIso(new Date(y, targetMonthIndex, Math.min(d, lastDay)));
}

/** Account whose name shares a word (3+ chars) with the typed text, e.g. "HDFC" in
 * "Swiggy 450 HDFC" picks "HDFC ••4821". Returns undefined when none or several match. */
export function matchAccountByText<T extends { id: string; name: string }>(text: string, accounts: T[]): T | undefined {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (words.length === 0) return undefined;
  const matches = accounts.filter((account) => {
    const name = account.name.toLowerCase();
    return words.some((word) => name.split(/[^a-z0-9]+/).includes(word));
  });
  return matches.length === 1 ? matches[0] : undefined;
}
