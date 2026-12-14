import { INVESTMENT_EXPENSE_CATEGORY_NAME } from "@repo/shared/logic";
import { accountFlow, formatPct, formatShortDate, lastMonthKeys, monthLabel, nextMonthStart, savingsRate, spendingTrend, yearReview, type ReportTransaction } from "./cashflowReports";

const txn = (partial: Partial<ReportTransaction> & Pick<ReportTransaction, "type" | "amount" | "date">): ReportTransaction => ({
  from_account_id: "a",
  to_account_id: null,
  ...partial,
});

describe("month helpers", () => {
  it("lists months oldest first across a year boundary", () => {
    expect(lastMonthKeys(3, "2027-01-15")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(nextMonthStart("2026-12-14")).toBe("2027-01-01");
    expect(monthLabel("2026-12")).toBe("Dec");
    expect(monthLabel("2026-12", true)).toBe("Dec 2026");
  });
});

describe("spendingTrend", () => {
  it("buckets operational expenses by month and drops capital transfers and other months", () => {
    const { months, categories } = spendingTrend(
      [
        txn({ type: "Expense", amount: 100, date: "2026-11-02", category: { name: "Food" } }),
        txn({ type: "Expense", amount: 50, date: "2026-12-02", category: { name: "Food" } }),
        txn({ type: "Expense", amount: 70, date: "2026-12-03", category: null }),
        txn({ type: "Expense", amount: 999, date: "2026-12-04", category: { name: INVESTMENT_EXPENSE_CATEGORY_NAME } }),
        txn({ type: "Expense", amount: 5, date: "2026-09-01", category: { name: "Food" } }),
        txn({ type: "Income", amount: 400, date: "2026-12-01" }),
      ],
      ["2026-11", "2026-12"]
    );
    expect(months.map((m) => m.total)).toEqual([100, 120]);
    expect(categories).toEqual([
      { name: "Food", total: 150 },
      { name: "Uncategorised", total: 70 },
    ]);
  });
});

describe("accountFlow", () => {
  it("counts transfers out of the source and into the destination", () => {
    const rows = accountFlow([
      txn({ type: "Income", amount: 1000, date: "2026-12-01", from_account: { name: "HDFC" } }),
      txn({ type: "Transfer", amount: 300, date: "2026-12-02", to_account_id: "b", from_account: { name: "HDFC" }, to_account: { name: "Wallet" } }),
      txn({ type: "Expense", amount: 100, date: "2026-12-03", from_account_id: "b", from_account: { name: "Wallet" } }),
    ]);
    expect(rows).toEqual([
      { id: "a", name: "HDFC", in: 1000, out: 300, net: 700 },
      { id: "b", name: "Wallet", in: 300, out: 100, net: 200 },
    ]);
  });
});

describe("yearReview", () => {
  it("totals the year and finds the biggest month and top category", () => {
    const review = yearReview(
      [
        txn({ type: "Income", amount: 5000, date: "2026-03-01" }),
        txn({ type: "Expense", amount: 800, date: "2026-03-05", category: { name: "Rent" } }),
        txn({ type: "Expense", amount: 1200, date: "2026-07-05", category: { name: "Travel" } }),
        txn({ type: "Expense", amount: 900, date: "2025-07-05", category: { name: "Travel" } }),
      ],
      2026
    );
    expect(review.income).toBe(5000);
    expect(review.expense).toBe(2000);
    expect(review.biggestMonth).toEqual({ key: "2026-07", expense: 1200 });
    expect(review.topCategory).toEqual({ name: "Travel", total: 1200 });
  });

  it("has no biggest month or top category for an empty year", () => {
    const review = yearReview([], 2026);
    expect(review.biggestMonth).toBeNull();
    expect(review.topCategory).toBeNull();
  });
});

describe("savingsRate and formatPct", () => {
  it("never divides by zero and never shows -0%", () => {
    expect(savingsRate(0, 500)).toBe(0);
    expect(savingsRate(1000, 400)).toBe(60);
    expect(formatPct(-0.01)).toBe("0%");
    expect(formatPct(60.94)).toBe("60.9%");
  });
});

describe("formatShortDate", () => {
  it("formats without timezone drift and passes through bad input", () => {
    expect(formatShortDate("2026-12-28")).toBe("28 Dec 2026");
    expect(formatShortDate("2027-01-01")).toBe("1 Jan 2027");
    expect(formatShortDate("soon")).toBe("soon");
  });
});
