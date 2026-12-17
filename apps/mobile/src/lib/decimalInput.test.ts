import { displayDecimalText, parseDecimalText, sanitizeDecimalText } from "./decimalInput";

describe("sanitizeDecimalText", () => {
  it("keeps a trailing decimal point while typing", () => {
    expect(sanitizeDecimalText("7.")).toBe("7.");
  });

  it("keeps leading zeros after the point", () => {
    expect(sanitizeDecimalText("0.05")).toBe("0.05");
  });

  it("drops a second decimal point", () => {
    expect(sanitizeDecimalText("1.2.3")).toBe("1.23");
  });

  it("strips grouping separators and currency symbols", () => {
    expect(sanitizeDecimalText("₹1,200.50")).toBe("1200.50");
  });
});

describe("parseDecimalText", () => {
  it("parses a partial decimal", () => {
    expect(parseDecimalText("7.")).toBe(7);
  });

  it("returns undefined for empty or point-only text", () => {
    expect(parseDecimalText("")).toBeUndefined();
    expect(parseDecimalText(".")).toBeUndefined();
  });
});

describe("displayDecimalText", () => {
  it("shows the typed text while it matches the value", () => {
    expect(displayDecimalText("7.", 7)).toBe("7.");
    expect(displayDecimalText("7.50", 7.5)).toBe("7.50");
  });

  it("shows the value when it was set from outside", () => {
    expect(displayDecimalText("12", 450)).toBe("450");
  });

  it("clears stale text after a form reset", () => {
    expect(displayDecimalText("450", undefined)).toBe("");
  });

  it("keeps a lone point while the value is still empty", () => {
    expect(displayDecimalText(".", undefined)).toBe(".");
  });
});
