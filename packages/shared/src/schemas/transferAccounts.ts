import type { z } from "zod";

interface TransferFields {
  type: "Income" | "Expense" | "Transfer";
  from_account_id: string;
  to_account_id?: string | null;
}

/** A transfer moves money between two different accounts; without this, a Transfer saved with
 * no destination (or the same account on both sides) silently changes no balance. */
export function refineTransferAccounts(value: TransferFields, ctx: z.RefinementCtx): void {
  if (value.type !== "Transfer") return;
  if (!value.to_account_id) {
    ctx.addIssue({ code: "custom", path: ["to_account_id"], message: "Choose the account to transfer into" });
    return;
  }
  if (value.to_account_id === value.from_account_id) {
    ctx.addIssue({ code: "custom", path: ["to_account_id"], message: "Pick a different account to transfer into" });
  }
}
