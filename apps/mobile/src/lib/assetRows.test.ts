import { ASSET_CLASS_COUNT, describeAsset, emptyDefaultsFor, formatMaturity, maskTail } from "./assetRows";

const money = (n: number) => `₹${n}`;
const today = new Date(2026, 11, 13);
const meta = { user_id: "u", created_at: "", updated_at: "" };

describe("asset rows", () => {
  it("counts 13 asset classes, excluding loans", () => {
    expect(ASSET_CLASS_COUNT).toBe(13);
  });

  it("masks account numbers to the last three characters", () => {
    expect(maskTail("50100 2234 812")).toBe("••812");
    expect(maskTail(null)).toBe("");
  });

  it("shows the year only for maturities outside this year", () => {
    expect(formatMaturity("2026-12-28", today)).toMatch(/28 Dec/);
    expect(formatMaturity("2031-01-04", today)).toMatch(/Jan 2031/);
  });

  it("values a withdrawn FD at zero, matching net worth", () => {
    const row = describeAsset.fd(
      { ...meta, id: "f", bank: "HDFC Bank", principal: 450000, maturity_value: 482625, maturity_date: "2027-01-04", rate_pct: 7.25, withdrawn: true },
      money,
      today
    );
    expect(row.value).toBe(0);
    expect(row.flag).toEqual({ label: "Withdrawn", tone: "neutral" });
  });

  it("values gold at grams x rate with gain over purchase", () => {
    const row = describeAsset.gold({ ...meta, id: "g", description: "Coins", grams: 10, rate_per_gram: 7000, purchase_value: 60000 }, money);
    expect(row.value).toBe(70000);
    expect(row.change).toBe(10000);
    expect(row.detail).toBe("10 g · ₹7000/g");
  });

  it("builds blank defaults per field type", () => {
    expect(
      emptyDefaultsFor(
        [
          { name: "bank", type: "text" },
          { name: "principal", type: "number" },
          { name: "maturity_date", type: "date" },
          { name: "tier", type: "enum", options: ["Tier I", "Tier II"] },
          { name: "withdrawn", type: "boolean" },
        ],
        "2026-12-13"
      )
    ).toEqual({ bank: "", principal: undefined, maturity_date: "2026-12-13", tier: "Tier I", withdrawn: false });
  });
});
