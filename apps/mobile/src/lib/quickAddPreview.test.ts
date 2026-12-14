import { parseQuickAdd } from "@repo/shared/logic";
import { previewQuickAdd } from "./quickAddPreview";

const today = new Date(2026, 11, 14);

describe("previewQuickAdd", () => {
  it("labels a plain spend as an expense with its amount", () => {
    const preview = previewQuickAdd(parseQuickAdd("spent 450 on swiggy", today));
    expect(preview.label).toBe("Expense");
    expect(preview.summary).toContain("₹450");
  });

  it("shows nothing for text it cannot read yet", () => {
    expect(previewQuickAdd(parseQuickAdd("hello", today))).toEqual({ label: null, summary: null });
  });

  it("labels lending as cashbook with the person", () => {
    const preview = previewQuickAdd(parseQuickAdd("lent 2000 to rohan", today));
    expect(preview.label).toBe("Cashbook");
    expect(preview.summary?.toLowerCase()).toContain("rohan");
  });
});
