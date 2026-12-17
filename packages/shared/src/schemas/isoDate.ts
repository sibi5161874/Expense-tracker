import { z } from "zod";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD (rejects 2025-02-30, 2025-13-01). */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export const ISO_DATE_FORMAT_MESSAGE = "Use YYYY-MM-DD, e.g. 2025-01-31";

/**
 * Required date column value. Every date column in the schema is Postgres `date`, which
 * rejects anything else with a raw database error, so the format is checked here instead.
 */
export function isoDate(requiredMessage: string) {
  return z
    .string()
    .min(1, requiredMessage)
    .refine((value) => isValidIsoDate(value), ISO_DATE_FORMAT_MESSAGE);
}
