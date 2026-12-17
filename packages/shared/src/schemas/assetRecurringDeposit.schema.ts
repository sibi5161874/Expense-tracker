import { z } from "zod";
import { isoDate } from "./isoDate";

export const assetRecurringDepositSchema = z.object({
  bank: z.string().min(1, "Bank is required"),
  monthly_installment: z.number().positive("Monthly installment must be greater than 0"),
  rate_pct: z.number().nonnegative(),
  start_date: isoDate("Start date is required"),
  maturity_date: isoDate("Maturity date is required"),
  maturity_value: z.number().nonnegative(),
});

export type AssetRecurringDepositInput = z.infer<typeof assetRecurringDepositSchema>;
