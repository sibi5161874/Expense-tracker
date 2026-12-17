import { describe, expect, it } from "vitest";
import { isValidIsoDate } from "./isoDate";
import { recurringTransactionSchema } from "./recurringTransaction.schema";
import { transactionSchema } from "./transaction.schema";

const SAVINGS = "11111111-1111-4111-8111-111111111111";
const WALLET = "22222222-2222-4222-8222-222222222222";

const expense = {
  date: "2025-01-31",
  type: "Expense" as const,
  amount: 450,
  from_account_id: SAVINGS,
};

function issuePaths(result: ReturnType<typeof transactionSchema.safeParse>): string[] {
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("isValidIsoDate", () => {
  it.each(["2025-01-31", "2024-02-29", "2000-12-01"])("accepts %s", (value) => {
    expect(isValidIsoDate(value)).toBe(true);
  });

  it.each(["15/01/2024", "2024-13-01", "2025-02-29", "2025-04-31", "2025-1-5", "2025-01-00", ""])(
    "rejects %s",
    (value) => {
      expect(isValidIsoDate(value)).toBe(false);
    }
  );
});

describe("transactionSchema", () => {
  it("accepts a plain expense", () => {
    expect(transactionSchema.safeParse(expense).success).toBe(true);
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    expect(issuePaths(transactionSchema.safeParse({ ...expense, date: "31/01/2025" }))).toEqual(["date"]);
  });

  it("rejects an impossible calendar date", () => {
    expect(issuePaths(transactionSchema.safeParse({ ...expense, date: "2025-02-30" }))).toEqual(["date"]);
  });

  it("rejects a transfer with no destination account", () => {
    const result = transactionSchema.safeParse({ ...expense, type: "Transfer", to_account_id: null });
    expect(issuePaths(result)).toEqual(["to_account_id"]);
  });

  it("rejects a transfer into the same account", () => {
    const result = transactionSchema.safeParse({ ...expense, type: "Transfer", to_account_id: SAVINGS });
    expect(issuePaths(result)).toEqual(["to_account_id"]);
  });

  it("accepts a transfer between two accounts", () => {
    expect(transactionSchema.safeParse({ ...expense, type: "Transfer", to_account_id: WALLET }).success).toBe(true);
  });

  it("ignores to_account_id on non-transfers", () => {
    expect(transactionSchema.safeParse({ ...expense, to_account_id: SAVINGS }).success).toBe(true);
  });
});

describe("recurringTransactionSchema", () => {
  const monthly = { ...expense, frequency: "Monthly" as const, next_run_date: "2025-02-28" };

  it("rejects a recurring transfer into the same account", () => {
    const result = recurringTransactionSchema.safeParse({ ...monthly, type: "Transfer", to_account_id: SAVINGS });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed start date", () => {
    expect(recurringTransactionSchema.safeParse({ ...monthly, next_run_date: "28-02-2025" }).success).toBe(false);
  });
});
