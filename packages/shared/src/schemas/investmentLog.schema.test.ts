import { describe, it, expect } from "vitest";
import { investmentLogSchema } from "./investmentLog.schema";

describe("investmentLogSchema", () => {
  const baseValid = {
    date: "2026-03-15",
    symbol: "INFY",
    exchange: "NSE",
    quantity: 10,
    price: 1500,
    linked_account_id: "550e8400-e29b-41d4-a716-446655440000",
    asset_type: "Stock" as const,
  };

  it("parses BUY with fees", () => {
    const parsed = investmentLogSchema.parse({
      ...baseValid,
      action: "BUY",
      fees: 25.5,
    });
    expect(parsed.action).toBe("BUY");
    expect(parsed.fees).toBe(25.5);
  });

  it("parses SELL with fees", () => {
    const parsed = investmentLogSchema.parse({
      ...baseValid,
      action: "SELL",
      fees: 30.75,
    });
    expect(parsed.action).toBe("SELL");
    expect(parsed.fees).toBe(30.75);
  });

  it("parses FEE action with fees and account_id", () => {
    const parsed = investmentLogSchema.parse({
      ...baseValid,
      action: "FEE",
      quantity: 0,
      price: 0,
      fees: 15.34,
      account_id: "550e8400-e29b-41d4-a716-446655440000",
      description: "DP Charges",
      fees_source: "broker_tax_pnl",
    });
    expect(parsed.action).toBe("FEE");
    expect(parsed.fees).toBe(15.34);
    expect(parsed.description).toBe("DP Charges");
    expect(parsed.fees_source).toBe("broker_tax_pnl");
  });

  it("parses BONUS action with defaulted price 0", () => {
    const parsed = investmentLogSchema.parse({
      date: "2026-03-15",
      symbol: "TCS",
      exchange: "NSE",
      action: "BONUS",
      quantity: 5,
      asset_type: "Stock",
    });
    expect(parsed.action).toBe("BONUS");
    expect(parsed.quantity).toBe(5);
    expect(parsed.price).toBe(0);
    expect(parsed.fees).toBe(0);
  });

  it("defaults missing fees to 0 for both BUY and SELL", () => {
    const parsedBuy = investmentLogSchema.parse({
      ...baseValid,
      action: "BUY",
    });
    expect(parsedBuy.fees).toBe(0);

    const parsedSell = investmentLogSchema.parse({
      ...baseValid,
      action: "SELL",
    });
    expect(parsedSell.fees).toBe(0);
  });

  it("rejects negative fees", () => {
    expect(() =>
      investmentLogSchema.parse({
        ...baseValid,
        action: "BUY",
        fees: -10,
      })
    ).toThrow();
  });
});
