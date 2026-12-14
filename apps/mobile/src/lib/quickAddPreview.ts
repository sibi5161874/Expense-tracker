import type { ParseResult } from "@repo/shared/schemas";

export interface QuickAddPreview {
  /** "Expense", "Income", "Transfer", "Investment", "Cashbook" or null when nothing is recognised yet. */
  label: string | null;
  /** One-line summary of what will be pre-filled, e.g. "₹450 · Food" or "Buy 10 INFY". */
  summary: string | null;
}

const TYPE_LABEL: Record<"expense" | "income" | "transfer", string> = { expense: "Expense", income: "Income", transfer: "Transfer" };
const ACTION_LABEL: Record<"BUY" | "SELL" | "DIVIDEND", string> = { BUY: "Buy", SELL: "Sell", DIVIDEND: "Dividend from" };

function rupees(n: number): string {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function join(parts: Array<string | null | undefined | false>): string | null {
  const kept = parts.filter((p): p is string => typeof p === "string" && p.length > 0);
  return kept.length > 0 ? kept.join(" · ") : null;
}

/** Live preview of the offline parse, shown while typing and before the form opens. */
export function previewQuickAdd(result: ParseResult): QuickAddPreview {
  const c = result.candidate;
  switch (result.kind) {
    case "transaction":
      return { label: TYPE_LABEL[c.type ?? "expense"], summary: join([c.amount !== undefined && rupees(c.amount), c.category, c.description]) };
    case "investment": {
      const action = c.action ? ACTION_LABEL[c.action] : "Buy";
      return { label: "Investment", summary: join([[action, c.quantity !== undefined ? String(c.quantity) : null, c.symbol].filter(Boolean).join(" "), c.price !== undefined && `@ ${rupees(c.price)}`]) };
    }
    case "cashbook": {
      const who = [c.flow === "Received" ? "Received from" : "Gave to", c.counterparty].filter(Boolean).join(" ");
      return { label: "Cashbook", summary: join([who, c.amount !== undefined && rupees(c.amount)]) };
    }
    default:
      return { label: null, summary: null };
  }
}
