import { describeRestoredWriteFailure, isRestoredWrite } from "./restoredWriteFailure";

describe("isRestoredWrite", () => {
  it("flags a write submitted before this app run started", () => {
    expect(isRestoredWrite(1_000, 2_000)).toBe(true);
  });

  it("ignores writes made in this run", () => {
    expect(isRestoredWrite(2_500, 2_000)).toBe(false);
  });

  it("ignores mutations that were never submitted", () => {
    expect(isRestoredWrite(0, 2_000)).toBe(false);
  });
});

describe("describeRestoredWriteFailure", () => {
  it("names the entity for a hook-style key", () => {
    const error = Object.assign(new Error("invalid input syntax for type date"), { code: "22007" });
    expect(describeRestoredWriteFailure(["createTransaction"], error)).toBe(
      "Could not save the transaction you added offline: its date is not in YYYY-MM-DD format. Enter it again to keep it."
    );
  });

  it("names the entity for an asset key", () => {
    expect(describeRestoredWriteFailure(["fixedDeposits", "remove"], new Error("network down"))).toBe(
      "Could not delete the fixed deposit you removed offline: network down. Enter it again to keep it."
    );
  });

  it("reads update and snapshot keys", () => {
    expect(describeRestoredWriteFailure(["updateCashbook"], new Error("x"))).toContain("offline changes to a cashbook entry");
    expect(describeRestoredWriteFailure(["takeNetWorthSnapshot"], new Error("x"))).toContain("net worth snapshot you added");
  });

  it("falls back for an unknown key and a non-Error rejection", () => {
    expect(describeRestoredWriteFailure(["somethingElse"], "boom")).toBe(
      "Could not sync a change you made offline: the server rejected it. Enter it again to keep it."
    );
  });
});
