import { z } from "zod";

/** Every CSV import route shares this shape at minimum — `commit` toggles preview vs. actual
 * insert, matching the client's two-step "preview then confirm" import flow. Used as-is by
 * the cashbook, investment-log, and transactions import routes; extended below for the two
 * routes that also need an account to post into. */
export const importCsvSchema = z.object({
  csv: z.string().min(1),
  commit: z.boolean().optional(),
});

export type ImportCsvInput = z.infer<typeof importCsvSchema>;

/** `mapping` is only shape-checked here (an object, or absent) — its actual column names are
 * deep-validated against the file's real headers separately in the route itself, since that
 * check needs the parsed CSV's header row, which isn't available at the request-body-schema
 * stage. */
export const bankStatementImportSchema = importCsvSchema.extend({
  account_id: z.string().min(1),
  bank: z.string().optional(),
  mapping: z.record(z.string(), z.unknown()).optional(),
  /** Seeds the running-balance reconciliation chain across a chunked commit — the previous
   * chunk's returned `reconciliation.lastBalance`. Absent (or null) means "start fresh", the
   * correct behavior for a whole-file preview or the first chunk of a commit. */
  previous_balance: z.number().nullable().optional(),
  /** Row numbers (1-indexed, header = row 1 — same numbering `buildBankStatementImportPlan`
   * uses) the user explicitly confirmed are NOT dividends after review, so they import as
   * normal transactions instead of being routed to the dividend review step again. */
  dividend_skip_rows: z.array(z.number()).optional(),
});

export type BankStatementImportInput = z.infer<typeof bankStatementImportSchema>;

export const brokerImportSchema = z.object({
  csv: z.string().optional(),
  commit: z.boolean().optional(),
  linked_account_id: z.string().optional(),
  broker_account_id: z.string().optional(),
  settlement_account_id: z.string().optional(),
  client_id: z.string().optional(),
  broker: z.string().optional(),
  mapping: z.record(z.string(), z.unknown()).optional(),
  reconciliation_confirmed: z.boolean().optional(),
  file_base64: z.string().optional(),
  workbook: z.record(z.string(), z.any()).optional(),
});

export type BrokerImportInput = z.infer<typeof brokerImportSchema>;
