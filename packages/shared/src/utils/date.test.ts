import { afterEach, describe, expect, it, vi } from "vitest";
import { addYearsIso, toLocalIsoDate, todayIso } from "./date";

describe("toLocalIsoDate", () => {
  it("uses the local calendar day, not the UTC one", () => {
    const earlyMorning = new Date(2025, 0, 15, 1, 0, 0);
    expect(toLocalIsoDate(earlyMorning)).toBe("2025-01-15");
  });

  it("zero-pads month and day", () => {
    expect(toLocalIsoDate(new Date(2025, 2, 5))).toBe("2025-03-05");
  });
});

describe("todayIso", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the local date just after midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2025, 5, 1, 0, 30, 0));
    expect(todayIso()).toBe("2025-06-01");
  });
});

describe("addYearsIso", () => {
  it("adds whole years", () => {
    expect(addYearsIso("2020-06-15", 8)).toBe("2028-06-15");
  });

  it("clamps 29 Feb to 28 Feb in a non-leap target year", () => {
    expect(addYearsIso("2024-02-29", 21)).toBe("2045-02-28");
  });

  it("keeps 29 Feb when the target year is a leap year", () => {
    expect(addYearsIso("2024-02-29", 4)).toBe("2028-02-29");
  });

  it("ignores a time component", () => {
    expect(addYearsIso("2024-01-31T18:30:00.000Z", 1)).toBe("2025-01-31");
  });
});
