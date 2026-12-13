import type { NetWorthBreakdown } from "@repo/shared/logic";
import { allocationFromBreakdown, netWorthChangeThisMonth } from "./dashboardAllocation";

const EMPTY: NetWorthBreakdown = {
  cashAndBankTotal: 0,
  fixedDepositsTotal: 0,
  goldTotal: 0,
  epfTotal: 0,
  npsTotal: 0,
  ssyTotal: 0,
  sgbTotal: 0,
  ulipTotal: 0,
  realEstateTotal: 0,
  ppfTotal: 0,
  recurringDepositsTotal: 0,
  nscTotal: 0,
  vehiclesTotal: 0,
  cryptoTotal: 0,
  portfolioValue: 0,
  liabilitiesTotal: 0,
  netWorth: 0,
};

describe("allocationFromBreakdown", () => {
  it("returns nothing when there are no assets", () => {
    expect(allocationFromBreakdown(EMPTY)).toEqual([]);
  });

  it("groups classes, drops empty buckets and sorts largest first", () => {
    const groups = allocationFromBreakdown({ ...EMPTY, portfolioValue: 600, epfTotal: 200, ppfTotal: 100, goldTotal: 100 });
    expect(groups.map((g) => g.key)).toEqual(["investments", "retirement", "gold"]);
    expect(groups.map((g) => g.pct)).toEqual([60, 30, 10]);
  });

  it("rounds shares so they always total 100", () => {
    const groups = allocationFromBreakdown({ ...EMPTY, portfolioValue: 1, goldTotal: 1, cashAndBankTotal: 1 });
    expect(groups.reduce((sum, g) => sum + g.pct, 0)).toBe(100);
  });

  it("ignores negative bucket values", () => {
    const groups = allocationFromBreakdown({ ...EMPTY, portfolioValue: 500, cashAndBankTotal: -200 });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.pct).toBe(100);
  });
});

describe("netWorthChangeThisMonth", () => {
  const today = new Date("2026-12-13T10:00:00Z");

  it("compares against the earliest snapshot this month", () => {
    const change = netWorthChangeThisMonth(
      110,
      [
        { snapshot_date: "2026-12-10", net_worth: 105 },
        { snapshot_date: "2026-12-01", net_worth: 100 },
        { snapshot_date: "2026-11-30", net_worth: 50 },
      ],
      today
    );
    expect(change).toEqual({ amount: 10, pct: 10 });
  });

  it("returns null without a snapshot this month", () => {
    expect(netWorthChangeThisMonth(110, [{ snapshot_date: "2026-11-30", net_worth: 50 }], today)).toBeNull();
  });

  it("leaves pct null when the baseline was zero", () => {
    expect(netWorthChangeThisMonth(40, [{ snapshot_date: "2026-12-02", net_worth: 0 }], today)).toEqual({ amount: 40, pct: null });
  });
});
