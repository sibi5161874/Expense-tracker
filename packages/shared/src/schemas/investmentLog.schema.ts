import { z } from "zod";
import { isoDate } from "./isoDate";

export const investmentLogSchema = z.object({
  date: isoDate("Date is required"),
  symbol: z.string().min(1, "Symbol is required"),
  exchange: z.string().min(1, "Exchange is required"),
  action: z.enum(["BUY", "SELL", "SIP", "DIVIDEND", "BONUS", "SPLIT", "FEE"]),
  quantity: z.number().nonnegative("Quantity must be non-negative").default(0),
  price: z.number().nonnegative("Price must be non-negative").default(0),
  fees: z.number().nonnegative("Fees must be non-negative").default(0),
  bonus_split_extra_units: z.number().nullable().optional(),
  linked_account_id: z.string().uuid("Linked account is required").nullable().optional(),
  account_id: z.string().uuid().nullable().optional(),
  fees_source: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  source_metadata: z.record(z.string(), z.any()).nullable().optional(),
  asset_type: z.enum(["Stock", "ETF", "Mutual Fund", "Crypto", "Bond", "Other"]),
  notes: z.string().nullable().optional(),
});

export type InvestmentLogInput = z.input<typeof investmentLogSchema>;
export type InvestmentLogOutput = z.output<typeof investmentLogSchema>;
