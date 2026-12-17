/** Strips everything but digits and the first decimal point, so "1,200.50" → "1200.50" and
 * "1.2.3" → "1.23". The raw text is kept for display: parsing "7." to 7 and echoing it back
 * would delete the point before the next digit could be typed. */
export function sanitizeDecimalText(raw: string): string {
  return raw.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
}

export function parseDecimalText(text: string): number | undefined {
  const parsed = Number.parseFloat(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * The text to show for a numeric field: the user's own typing while it still parses to the form
 * value, otherwise the value itself (it was changed from outside, e.g. by the quick-add parser
 * or a form reset).
 */
export function displayDecimalText(typed: string, value: number | null | undefined): string {
  if (value === undefined || value === null) return parseDecimalText(typed) === undefined ? typed : "";
  return parseDecimalText(typed) === value ? typed : String(value);
}
