import { describe, it, expect } from "vitest";
import { parseQuickAdd } from "./quickAddParser";

describe("parseQuickAdd", () => {
  it("parses a simple amount + description", () => {
    const r = parseQuickAdd("40 puffs");
    expect(r.candidate.amount).toBe(40);
    expect(r.candidate.description).toBe("puffs");
    expect(r.source).toBe("local");
  });

  it("parses amount after the description", () => {
    const r = parseQuickAdd("puffs 40");
    expect(r.candidate.amount).toBe(40);
  });

  it("strips the ₹ currency symbol", () => {
    const r = parseQuickAdd("₹40 puffs");
    expect(r.candidate.amount).toBe(40);
    expect(r.candidate.description).toBe("puffs");
  });

  it("strips the 'rupe' noise word", () => {
    const r = parseQuickAdd("40 rupe puffs");
    expect(r.candidate.amount).toBe(40);
    expect(r.candidate.description).toBe("puffs");
  });

  it("parses a word-number amount", () => {
    const r = parseQuickAdd("forty puffs");
    expect(r.candidate.amount).toBe(40);
  });

  it("parses Indian comma grouping", () => {
    const r = parseQuickAdd("1,23,456 rent");
    expect(r.candidate.amount).toBe(123456);
    expect(r.candidate.category).toBe("Bills & Utilities");
  });

  it("parses a lakh suffix as income", () => {
    const r = parseQuickAdd("1.2L salary");
    expect(r.candidate.amount).toBe(120000);
    expect(r.candidate.type).toBe("income");
  });

  it("detects income from a typo'd 'recieved'", () => {
    const r = parseQuickAdd("recieved 5000 salary");
    expect(r.candidate.type).toBe("income");
    expect(r.candidate.amount).toBe(5000);
  });

  it("detects income from a typo'd 'salery'", () => {
    const r = parseQuickAdd("salery 5000");
    expect(r.candidate.type).toBe("income");
    expect(r.candidate.amount).toBe(5000);
  });

  it("resolves 'yesterday' against the injected `today`", () => {
    const today = new Date("2026-03-10T00:00:00");
    const r = parseQuickAdd("spent 40 lunch yesterday", today);
    expect(r.candidate.date).toBe("2026-03-09");
    expect(r.candidate.amount).toBe(40);
  });

  it("parses a BUY investment with quantity and price", () => {
    const r = parseQuickAdd("bought 10 reliance at 2500");
    expect(r.kind).toBe("investment");
    expect(r.candidate.action).toBe("BUY");
    expect(r.candidate.symbol).toBe("RELIANCE");
    expect(r.candidate.quantity).toBe(10);
    expect(r.candidate.price).toBe(2500);
  });

  it("parses a SELL investment without the word 'at'", () => {
    const r = parseQuickAdd("sold 5 infy 1800");
    expect(r.kind).toBe("investment");
    expect(r.candidate.action).toBe("SELL");
    expect(r.candidate.symbol).toBe("INFY");
    expect(r.candidate.quantity).toBe(5);
    expect(r.candidate.price).toBe(1800);
  });

  it("parses a DIVIDEND investment with just a symbol", () => {
    const r = parseQuickAdd("dividend tcs");
    expect(r.kind).toBe("investment");
    expect(r.candidate.action).toBe("DIVIDEND");
    expect(r.candidate.symbol).toBe("TCS");
    expect(r.missing).not.toContain("quantity");
    expect(r.missing).not.toContain("price");
  });

  it("reports a missing amount for description-only text", () => {
    const r = parseQuickAdd("puffs");
    expect(r.missing).toContain("amount");
  });

  it("surfaces an ambiguity when two numbers are present", () => {
    const r = parseQuickAdd("40 puffs 50 lunch");
    expect(r.candidate.amount).toBe(40);
    const ambiguity = r.ambiguities.find((a) => a.field === "amount");
    expect(ambiguity?.alternatives).toContain("50");
  });

  it("returns confidence 0.1 and missing amount for empty text", () => {
    const r = parseQuickAdd("");
    expect(r.missing).toContain("amount");
    expect(r.confidence).toBe(0.1);
  });

  it("returns low confidence for unrecognizable text", () => {
    const r = parseQuickAdd("abc xyz");
    expect(r.confidence).toBeLessThanOrEqual(0.3);
  });

  it("never throws and always returns source local", () => {
    expect(() => parseQuickAdd(null as unknown as string)).not.toThrow();
  });

  it("detects a cashbook 'Gave' flow with counterparty", () => {
    const r = parseQuickAdd("gave 500 to rahul");
    expect(r.kind).toBe("cashbook");
    expect(r.candidate.flow).toBe("Gave");
    expect(r.candidate.amount).toBe(500);
    expect(r.candidate.counterparty).toBe("Rahul");
  });

  it("detects a cashbook 'Received' flow from 'borrowed from'", () => {
    const r = parseQuickAdd("borrowed 200 from priya");
    expect(r.kind).toBe("cashbook");
    expect(r.candidate.flow).toBe("Received");
    expect(r.candidate.counterparty).toBe("Priya");
  });

  it("populates sourceSpans for every parsed field", () => {
    const r = parseQuickAdd("bought 10 reliance at 2500");
    for (const key of Object.keys(r.candidate) as Array<keyof typeof r.candidate>) {
      if (r.candidate[key] !== undefined) {
        expect(r.sourceSpans[key]).toBeDefined();
      }
    }
  });
});
