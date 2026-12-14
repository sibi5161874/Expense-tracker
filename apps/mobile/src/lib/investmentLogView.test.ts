import { describeLogEntry, filterLog, groupLogByMonth, type LogEntryLike } from "./investmentLogView";

const money = (n: number) => `₹${n}`;
const entry = (id: string, action: string, date: string, quantity = 10, price = 100, fees = 5, symbol = "INFY"): LogEntryLike => ({ id, action, date, quantity, price, fees, symbol });

describe("describeLogEntry", () => {
  it("adds charges to buys and takes them off sells", () => {
    expect(describeLogEntry(entry("1", "BUY", "2026-12-01"), money)).toEqual({ amount: 1005, direction: "out", detail: "10 @ ₹100" });
    expect(describeLogEntry(entry("2", "SELL", "2026-12-01"), money).amount).toBe(995);
  });

  it("treats a dividend's price as the payout, not quantity × price", () => {
    expect(describeLogEntry(entry("3", "DIVIDEND", "2026-12-01", 0, 450, 0), money)).toEqual({ amount: 450, direction: "in", detail: "Dividend received" });
  });

  it("shows bonus units without a cash amount", () => {
    const bonus = { ...entry("4", "BONUS", "2026-12-01", 0, 0, 0), bonus_split_extra_units: 20 };
    expect(describeLogEntry(bonus, money)).toEqual({ amount: 0, direction: "none", detail: "+20 units (bonus)" });
  });
});

describe("filterLog and groupLogByMonth", () => {
  const log = [entry("a", "BUY", "2026-11-03"), entry("b", "SIP", "2026-12-05", 1, 1, 0, "PPFAS"), entry("c", "SELL", "2026-12-07"), entry("d", "DIVIDEND", "2026-12-01")];

  it("filters by action group and symbol text", () => {
    expect(filterLog(log, "buys", "").map((e) => e.id)).toEqual(["a", "b"]);
    expect(filterLog(log, "all", "ppf").map((e) => e.id)).toEqual(["b"]);
  });

  it("groups newest month first, newest entry first", () => {
    expect(groupLogByMonth(log).map((g) => [g.key, g.entries.map((e) => e.id)])).toEqual([
      ["2026-12", ["c", "b", "d"]],
      ["2026-11", ["a"]],
    ]);
  });
});
