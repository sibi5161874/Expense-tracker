import { buildCashbookPeople, cashbookTotals, initials, type CashbookEntryLike } from "./cashbookPeople";

const entry = (id: string, counterparty: string, flow: "Gave" | "Received", amount: number, date: string, due_date: string | null = null): CashbookEntryLike => ({
  id,
  counterparty,
  flow,
  amount,
  date,
  due_date,
});

describe("buildCashbookPeople", () => {
  const entries = [
    entry("1", "Rohan Kulkarni", "Gave", 20000, "2026-11-20", "2026-12-02"),
    entry("2", "Ananya Sharma", "Gave", 12000, "2026-12-06"),
    entry("3", "Vikram Nair", "Received", 7500, "2026-12-01"),
    entry("4", "Meera Joshi", "Gave", 10000, "2026-10-01", "2026-11-01"),
    entry("5", "meera joshi ", "Received", 10000, "2026-11-18"),
  ];
  const people = buildCashbookPeople(entries, "2026-12-13");

  it("merges names case-insensitively and orders overdue, open, then settled", () => {
    expect(people.map((p) => p.name)).toEqual(["Rohan Kulkarni", "Ananya Sharma", "Vikram Nair", "Meera Joshi"]);
  });

  it("does not flag a repaid person as overdue", () => {
    const meera = people.find((p) => p.name === "Meera Joshi");
    expect(meera).toMatchObject({ net: 0, overdue: false, dueDate: null, lastDate: "2026-11-18", entryCount: 2 });
  });

  it("flags an unpaid past due date", () => {
    expect(people[0]).toMatchObject({ overdue: true, dueDate: "2026-12-02" });
  });

  it("totals what is still owed, not lifetime flows", () => {
    expect(cashbookTotals(people)).toEqual({ receivable: 32000, payable: 7500, net: 24500 });
  });
});

it("builds initials", () => {
  expect(initials("Rohan Kulkarni")).toBe("RK");
  expect(initials("meera")).toBe("ME");
  expect(initials("  ")).toBe("?");
});
