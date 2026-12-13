import { addMonthsIso, isoDaysAgo, matchAccountByText } from "./transactionSheet";

describe("isoDaysAgo", () => {
  it("uses the local calendar date", () => {
    const earlyMorning = new Date(2026, 11, 13, 1, 0);
    expect(isoDaysAgo(0, earlyMorning)).toBe("2026-12-13");
    expect(isoDaysAgo(1, earlyMorning)).toBe("2026-12-12");
  });

  it("crosses month boundaries", () => {
    expect(isoDaysAgo(1, new Date(2026, 2, 1))).toBe("2026-02-28");
  });
});

describe("addMonthsIso", () => {
  it("keeps the day when it exists", () => {
    expect(addMonthsIso("2026-12-10", 1)).toBe("2027-01-10");
  });

  it("clamps to the last day of a shorter month", () => {
    expect(addMonthsIso("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsIso("2028-01-31", 1)).toBe("2028-02-29");
  });
});

describe("matchAccountByText", () => {
  const accounts = [
    { id: "a", name: "HDFC ••4821" },
    { id: "b", name: "ICICI Coral" },
    { id: "c", name: "HDFC Credit" },
  ];

  it("matches a unique shared word", () => {
    expect(matchAccountByText("Swiggy 450 icici", accounts)?.id).toBe("b");
  });

  it("refuses to guess between several matches", () => {
    expect(matchAccountByText("Swiggy 450 HDFC", accounts)).toBeUndefined();
  });

  it("ignores short tokens", () => {
    expect(matchAccountByText("450 on", accounts)).toBeUndefined();
  });
});
