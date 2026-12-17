import type { MutationKey } from "@tanstack/react-query";

/** Module load time: any mutation submitted before this was queued in an earlier app run and
 * restored from AsyncStorage, so no screen is left to show its error. */
export const APP_STARTED_AT = Date.now();

export function isRestoredWrite(submittedAt: number, appStartedAt: number = APP_STARTED_AT): boolean {
  return submittedAt > 0 && submittedAt < appStartedAt;
}

const ENTITY_NOUNS: Record<string, string> = {
  Transaction: "transaction",
  InvestmentLog: "investment entry",
  Goal: "goal",
  Cashbook: "cashbook entry",
  Account: "account",
  Category: "category",
  InsurancePolicy: "insurance policy",
  BudgetLimit: "budget limit",
  NetWorthSnapshot: "net worth snapshot",
  RecurringTransaction: "recurring transaction",
  fixedDeposits: "fixed deposit",
  goldAssets: "gold holding",
  loanLiabilities: "loan",
  epfAccounts: "EPF account",
  npsAccounts: "NPS account",
  ssyAccounts: "SSY account",
  sgbHoldings: "SGB holding",
  ulipPolicies: "ULIP policy",
  realEstate: "property",
  ppfAccounts: "PPF account",
  recurringDeposits: "recurring deposit",
  nscCertificates: "NSC certificate",
  vehicles: "vehicle",
  cryptoAssets: "crypto holding",
};

type WriteAction = "create" | "update" | "remove";

const ACTION_PHRASE: Record<WriteAction, (noun: string) => string> = {
  create: (noun) => `Could not save the ${noun} you added offline`,
  update: (noun) => `Could not save your offline changes to a ${noun}`,
  remove: (noun) => `Could not delete the ${noun} you removed offline`,
};

/** Reads both key shapes registered in mutationDefaults.ts: `["createTransaction"]` and
 * `["fixedDeposits", "create"]`. */
function parseMutationKey(key: MutationKey | undefined): { action: WriteAction; noun: string } | null {
  if (!key || typeof key[0] !== "string") return null;
  const [first, second] = key;
  if (second === "create" || second === "update" || second === "remove") {
    const noun = ENTITY_NOUNS[first];
    return noun ? { action: second, noun } : null;
  }
  const match = /^(create|update|delete|take)(.+)$/.exec(first);
  if (!match) return null;
  const verb = match[1]!;
  const noun = ENTITY_NOUNS[match[2]!];
  if (!noun) return null;
  if (verb === "delete") return { action: "remove", noun };
  if (verb === "update") return { action: "update", noun };
  return { action: "create", noun };
}

const POSTGRES_REASONS: Record<string, string> = {
  "23505": "an identical entry already exists",
  "23503": "it refers to an account or record that no longer exists",
  "23514": "one of its values is not allowed",
  "22007": "its date is not in YYYY-MM-DD format",
  "22008": "its date is not a real calendar date",
  "42501": "your account is not allowed to make this change",
};

function failureReason(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    const known = POSTGRES_REASONS[error.code];
    if (known) return known;
  }
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return "the server rejected it";
}

export function describeRestoredWriteFailure(key: MutationKey | undefined, error: unknown): string {
  const parsed = parseMutationKey(key);
  const lead = parsed ? ACTION_PHRASE[parsed.action](parsed.noun) : "Could not sync a change you made offline";
  return `${lead}: ${failureReason(error)}. Enter it again to keep it.`;
}
