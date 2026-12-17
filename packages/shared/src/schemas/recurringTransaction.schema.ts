import { z } from "zod";
import { isoDate } from "./isoDate";
import { refineTransferAccounts } from "./transferAccounts";

export const recurringTransactionSchema = z
  .object({
    type: z.enum(["Income", "Expense", "Transfer"]),
    category_id: z.string().uuid().nullable().optional(),
    sub_category: z.string().optional(),
    amount: z.number().positive("Amount must be greater than 0"),
    from_account_id: z.string().uuid("From account is required"),
    to_account_id: z.string().uuid().nullable().optional(),
    notes: z.string().optional(),
    frequency: z.enum(["Weekly", "Monthly", "Quarterly", "Yearly"]),
    next_run_date: isoDate("Start date is required"),
    is_active: z.boolean().optional(),
  })
  .superRefine(refineTransferAccounts);

export type RecurringTransactionInput = z.infer<typeof recurringTransactionSchema>;
