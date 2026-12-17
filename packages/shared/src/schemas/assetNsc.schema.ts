import { z } from "zod";
import { isoDate } from "./isoDate";

export const assetNscSchema = z.object({
  certificate_number: z.string().min(1, "Certificate number is required"),
  purchase_value: z.number().nonnegative(),
  maturity_value: z.number().nonnegative(),
  rate_pct: z.number().nonnegative(),
  purchase_date: isoDate("Purchase date is required"),
  maturity_date: isoDate("Maturity date is required"),
});

export type AssetNscInput = z.infer<typeof assetNscSchema>;
