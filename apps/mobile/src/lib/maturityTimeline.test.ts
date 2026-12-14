import { buildMaturityEvents, daysBetween, dueSoon, groupMaturityEvents } from "./maturityTimeline";

const sources = {
  fds: [
    { id: "1", bank: "HDFC", maturity_date: "2027-01-10", maturity_value: 110000, withdrawn: false },
    { id: "2", bank: "SBI", maturity_date: "2026-12-20", maturity_value: 50000, withdrawn: true },
  ],
  rds: [{ id: "3", bank: "ICICI", maturity_date: "2026-12-30", maturity_value: 62000 }],
  nscs: [{ id: "4", certificate_number: "NSC000123456", maturity_date: "2029-04-01", maturity_value: 14000 }],
  policies: [{ id: "5", insurer: "LIC", policy_type: "Term", premium_due_date: "2026-12-01", premium_amount: 18000 }],
};

describe("maturity timeline", () => {
  it("lists events soonest first and drops withdrawn FDs", () => {
    const events = buildMaturityEvents(sources);
    expect(events.map((e) => e.id)).toEqual(["pol-5", "rd-3", "fd-1", "nsc-4"]);
    expect(events[3]!.title).toBe("NSC ••3456");
  });

  it("puts past items first, then groups by month", () => {
    const groups = groupMaturityEvents(buildMaturityEvents(sources), "2026-12-14", (k) => k);
    expect(groups.map((g) => g.key)).toEqual(["past", "2026-12", "2027-01", "2029-04"]);
    expect(groups[0]!.events[0]!.id).toBe("pol-5");
  });

  it("counts items due within 30 days, inclusive, and none in the past", () => {
    const soon = dueSoon(buildMaturityEvents(sources), "2026-12-14");
    expect(soon.map((e) => e.id)).toEqual(["rd-3", "fd-1"]);
  });

  it("measures days across month and DST-free boundaries", () => {
    expect(daysBetween("2026-12-14", "2027-01-13")).toBe(30);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });
});
