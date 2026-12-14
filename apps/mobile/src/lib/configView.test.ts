import { buildBudgetRows, formatInCurrency, monthBounds, summarizeAccounts, type AccountLike } from "./configView";

const account = (id: string, name: string, currency = "INR", opening = 0, is_active = true): AccountLike => ({
  id,
  name,
  type: "Bank",
  currency,
  opening_balance: opening,
  is_active,
});

describe("summarizeAccounts", () => {
  it("applies transactions, converts foreign balances and totals only active accounts", () => {
    const summary = summarizeAccounts(
      [account("a", "HDFC", "INR", 1000), account("b", "Wise", "USD", 100), account("c", "Old", "INR", 500, false)],
      [
        { type: "Expense", amount: 200, from_account_id: "a", to_account_id: null },
        { type: "Transfer", amount: 300, from_account_id: "a", to_account_id: "c" },
      ],
      { USD: 0.0125 }
    );
    expect(summary.rows.map((r) => r.account.name)).toEqual(["HDFC", "Wise", "Old"]);
    expect(summary.rows[0]!.balance).toBe(500);
    expect(summary.rows[1]!.balanceInr).toBe(8000);
    expect(summary.totalInr).toBe(8500);
    expect(summary.activeCount).toBe(2);
    expect(summary.unconverted).toEqual([]);
  });

  it("leaves a foreign account out of the total when its rate is missing", () => {
    const summary = summarizeAccounts([account("a", "HDFC", "INR", 1000), account("b", "Dubai", "AED", 50)], [], {});
    expect(summary.totalInr).toBe(1000);
    expect(summary.unconverted).toEqual(["AED"]);
    expect(summary.rows[0]!.balanceInr).toBeNull();
  });
});

describe("formatInCurrency", () => {
  it("uses Indian grouping for INR and the currency symbol otherwise", () => {
    expect(formatInCurrency(334950, "INR")).toBe("₹3,34,950");
    expect(formatInCurrency(-18450, "INR")).toBe("-₹18,450");
    expect(formatInCurrency(1420, "USD")).toBe("$1,420");
    expect(formatInCurrency(50, "AED")).toBe("AED 50");
  });
});

describe("buildBudgetRows", () => {
  it("sums only this month's expenses per category and orders by how used the limit is", () => {
    const rows = buildBudgetRows(
      [
        { id: "l1", category_id: "food", monthly_limit: 1000 },
        { id: "l2", category_id: "fuel", monthly_limit: 500 },
        { id: "l3", category_id: "gone", monthly_limit: 100 },
      ],
      [
        { id: "food", name: "Food" },
        { id: "fuel", name: "Fuel" },
      ],
      [
        { type: "Expense", amount: 400, from_account_id: "a", to_account_id: null, category_id: "food" },
        { type: "Expense", amount: 600, from_account_id: "a", to_account_id: null, category_id: "fuel" },
        { type: "Income", amount: 9000, from_account_id: "a", to_account_id: null, category_id: "food" },
      ]
    );
    expect(rows.map((r) => r.categoryName)).toEqual(["Fuel", "Food", "Deleted category"]);
    expect(rows[0]).toMatchObject({ spent: 600, progress: 1, status: "over" });
    expect(rows[1]).toMatchObject({ spent: 400, status: "ok" });
  });
});

describe("monthBounds", () => {
  it("covers the whole month, including leap Februaries", () => {
    expect(monthBounds("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthBounds("2026-12-14")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});
