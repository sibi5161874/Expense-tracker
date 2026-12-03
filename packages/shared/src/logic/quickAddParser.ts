import type { ParseResult, QuickAddCandidate, QuickAddKind } from "../schemas/quickAdd.schema";
import { DEFAULT_CATEGORY_RULES } from "./nlpParser";

/**
 * Deterministic, offline, typo-tolerant quick-add parser. Normalizes the new
 * `ParseResult` shape (see `schemas/quickAdd.schema.ts`) on top of the same category
 * dictionary `nlpParser.ts` already uses, so category detection stays consistent across
 * both quick-add pipelines rather than drifting into two separate keyword lists.
 */

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};

const BUY_WORDS = ["bought", "buy", "purchased"];
const SELL_WORDS = ["sold", "sell"];
const DIVIDEND_WORDS = ["dividend", "div"];
const INCOME_WORDS = ["received", "salary", "got", "earned", "credited"];
const CASHBOOK_GAVE_WORDS = ["gave", "lent"];
const CASHBOOK_RECEIVED_WORDS = ["borrowed", "took"];
const CURRENCY_NOISE = /(₹|\$|\brs\.?\b|\brupe\w*\b|\binr\b)/gi;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Hand-written Levenshtein distance — no external dependency, per project constraints. */
function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i]![0] = i;
  for (let j = 0; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i]![j] = a[i - 1] === b[j - 1]
        ? dp[i - 1]![j - 1]!
        : 1 + Math.min(dp[i - 1]![j - 1]!, dp[i - 1]![j]!, dp[i]![j - 1]!);
    }
  }
  return dp[a.length]![b.length]!;
}

/** Short trigger words (≤4 chars) must match exactly — a distance-2 typo budget on a
 * 4-letter word is wide enough to misfire on unrelated real words (e.g. "rent" is
 * distance 1 from "lent", which would wrongly route a rent expense into the cashbook
 * flow). Only longer words, where a 2-letter typo still clearly resembles the original,
 * get fuzzy matching. */
function findTriggerToken(text: string, words: string[]): string | undefined {
  const tokens = text.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const token of tokens) {
    for (const word of words) {
      if (word.length <= 4 ? token === word : Math.abs(token.length - word.length) <= 2 && levenshtein(token, word) <= 2) {
        return token;
      }
    }
  }
  return undefined;
}

interface NumberMatch {
  value: number;
  raw: string;
  index: number;
}

function extractNumbers(text: string): NumberMatch[] {
  const results: NumberMatch[] = [];
  const regex = /\d[\d,]*(?:\.\d+)?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const start = match.index;
    const end = start + match[0].length;
    const value = parseFloat(match[0].replace(/,/g, ""));
    if (isNaN(value)) continue;

    let raw = match[0];
    let scaled = value;
    const rest = text.slice(end);
    const attached = rest.match(/^(k|K|l|L)\b/);
    const lakhWord = rest.match(/^\s*(lakhs|lakh)\b/i);
    if (attached?.[1]) {
      scaled *= attached[1].toLowerCase() === "k" ? 1000 : 100000;
      raw += attached[1];
    } else if (lakhWord) {
      scaled *= 100000;
      raw += lakhWord[0];
    }
    results.push({ value: scaled, raw, index: start });
  }

  if (results.length === 0) {
    for (const [word, value] of Object.entries(NUMBER_WORDS)) {
      if (word === "hundred") continue;
      const m = text.match(new RegExp(`\\b${word}\\b`, "i"));
      if (m && m.index !== undefined) {
        results.push({ value, raw: m[0], index: m.index });
        break;
      }
    }
  }

  return results.sort((a, b) => a.index - b.index);
}

function toISODate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function extractDate(text: string, today: Date): { date?: string; raw?: string } {
  const lower = text.toLowerCase();

  if (/\bday before yesterday\b/.test(lower)) {
    const d = new Date(today);
    d.setDate(d.getDate() - 2);
    return { date: toISODate(d), raw: "day before yesterday" };
  }
  if (/\byesterday\b/.test(lower)) {
    const d = new Date(today);
    d.setDate(d.getDate() - 1);
    return { date: toISODate(d), raw: "yesterday" };
  }
  if (/\btoday\b/.test(lower)) {
    return { date: toISODate(today), raw: "today" };
  }

  const lastWeekday = lower.match(
    /\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/
  );
  if (lastWeekday?.[1]) {
    const targetDow = WEEKDAYS.indexOf(lastWeekday[1]);
    const d = new Date(today);
    let diff = (d.getDay() - targetDow + 7) % 7;
    if (diff === 0) diff = 7;
    d.setDate(d.getDate() - diff);
    return { date: toISODate(d), raw: lastWeekday[0] };
  }

  const isoMatch = text.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (isoMatch) return { date: isoMatch[0], raw: isoMatch[0] };

  return {};
}

function parseCashbookFields(text: string, flowWord: string): { flow: "Gave" | "Received"; counterparty?: string } {
  const flow: "Gave" | "Received" = CASHBOOK_GAVE_WORDS.includes(flowWord) ? "Gave" : "Received";
  const m = text.match(/\b(?:to|from)\s+([A-Za-z]{2,20})\b/i);
  const counterparty = m?.[1] ? m[1][0]!.toUpperCase() + m[1].slice(1).toLowerCase() : undefined;
  return { flow, counterparty };
}

function matchCategory(text: string): { category?: string; keyword?: string } {
  const lower = text.toLowerCase();
  for (const rule of DEFAULT_CATEGORY_RULES) {
    for (const keyword of rule.keywords) {
      if (new RegExp(`\\b${keyword}\\b`, "i").test(lower)) {
        return { category: rule.category, keyword };
      }
    }
  }
  return {};
}

function cleanDescription(text: string, removeTokens: Array<string | undefined>): string {
  let cleaned = text.replace(CURRENCY_NOISE, " ");
  for (const token of removeTokens) {
    if (!token) continue;
    cleaned = cleaned.replace(new RegExp(escapeRegex(token), "gi"), " ");
  }
  cleaned = cleaned.replace(/\b(at|on|for|to|from)\b/gi, " ");
  return cleaned.replace(/\s+/g, " ").replace(/^[\s,.-]+|[\s,.-]+$/g, "").trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface InvestmentExtraction {
  symbol?: string;
  quantity?: number;
  price?: number;
}

function parseInvestmentFields(text: string, action: "BUY" | "SELL" | "DIVIDEND"): InvestmentExtraction {
  if (action === "DIVIDEND") {
    const m = text.match(/\bdiv(?:idend)?\w*\s+([A-Za-z0-9&]{2,15})/i);
    return m?.[1] ? { symbol: m[1].toUpperCase() } : {};
  }

  const m = text.match(/(\d+(?:\.\d+)?)\s+([A-Za-z0-9&]{2,15})(?:\s+at\s+)?\s*(\d+(?:\.\d+)?)?/i);
  if (!m?.[1] || !m[2]) return {};
  return {
    quantity: parseFloat(m[1]),
    symbol: m[2].toUpperCase(),
    price: m[3] ? parseFloat(m[3]) : undefined,
  };
}

function computeMissing(kind: QuickAddKind, candidate: QuickAddCandidate): string[] {
  const missing: string[] = [];
  if (kind === "investment") {
    if (!candidate.action) missing.push("action");
    if (!candidate.symbol) missing.push("symbol");
    if (candidate.action !== "DIVIDEND") {
      if (candidate.quantity === undefined) missing.push("quantity");
      if (candidate.price === undefined) missing.push("price");
    }
  } else if (kind === "cashbook") {
    if (candidate.amount === undefined) missing.push("amount");
    if (!candidate.counterparty) missing.push("counterparty");
  } else {
    if (candidate.amount === undefined) missing.push("amount");
    if (!candidate.description) missing.push("description");
  }
  return missing;
}

function computeConfidence(kind: QuickAddKind, missing: string[], candidate: QuickAddCandidate): number {
  if ((kind === "transaction" || kind === "unknown") && candidate.amount === undefined && !candidate.description) {
    return 0.1;
  }
  if (kind === "unknown") return 0.3;
  if (missing.length === 0) return 0.9;
  if (missing.length === 1) return 0.6;
  return 0.3;
}

function emptyResult(sourceText: string): ParseResult {
  return {
    kind: "unknown",
    candidate: {},
    confidence: 0.1,
    sourceSpans: {},
    missing: ["amount"],
    ambiguities: [],
    source: "local",
    sourceText,
  };
}

function parseInternal(text: string, today: Date): ParseResult {
  const trimmed = text.trim();
  if (!trimmed) return emptyResult(text);

  const sourceSpans: Record<string, string> = {};
  const ambiguities: ParseResult["ambiguities"] = [];
  const candidate: QuickAddCandidate = {};

  const { date, raw: dateRaw } = extractDate(trimmed, today);
  if (date) {
    candidate.date = date;
    sourceSpans.date = dateRaw ?? date;
  }

  const numbers = extractNumbers(trimmed);
  const [firstNumber, ...extraNumbers] = numbers;
  if (extraNumbers.length > 0) {
    ambiguities.push({
      field: "amount",
      reason: "multiple numbers found in text",
      alternatives: extraNumbers.map((n) => String(n.value)),
    });
  }

  const gaveToken = findTriggerToken(trimmed, CASHBOOK_GAVE_WORDS);
  const receivedToken = findTriggerToken(trimmed, CASHBOOK_RECEIVED_WORDS);
  if (gaveToken || receivedToken) {
    const { flow, counterparty } = parseCashbookFields(trimmed, (gaveToken ?? receivedToken) as string);
    candidate.flow = flow;
    sourceSpans.flow = (gaveToken ?? receivedToken) as string;
    if (firstNumber) {
      candidate.amount = firstNumber.value;
      sourceSpans.amount = firstNumber.raw;
    }
    if (counterparty) {
      candidate.counterparty = counterparty;
      sourceSpans.counterparty = counterparty;
    }

    const missing = computeMissing("cashbook", candidate);
    return {
      kind: "cashbook",
      candidate,
      confidence: computeConfidence("cashbook", missing, candidate),
      sourceSpans,
      missing,
      ambiguities,
      source: "local",
      sourceText: trimmed,
    };
  }

  const buyToken = findTriggerToken(trimmed, BUY_WORDS);
  const sellToken = findTriggerToken(trimmed, SELL_WORDS);
  const divToken = findTriggerToken(trimmed, DIVIDEND_WORDS);

  if (divToken || buyToken || sellToken) {
    const action: "BUY" | "SELL" | "DIVIDEND" = divToken ? "DIVIDEND" : sellToken ? "SELL" : "BUY";
    const fields = parseInvestmentFields(trimmed, action);
    if (fields.symbol) {
      candidate.action = action;
      candidate.symbol = fields.symbol;
      sourceSpans.action = (divToken ?? sellToken ?? buyToken) as string;
      sourceSpans.symbol = fields.symbol;
      if (fields.quantity !== undefined) {
        candidate.quantity = fields.quantity;
        sourceSpans.quantity = String(fields.quantity);
      }
      if (fields.price !== undefined) {
        candidate.price = fields.price;
        sourceSpans.price = String(fields.price);
      }

      const missing = computeMissing("investment", candidate);
      return {
        kind: "investment",
        candidate,
        confidence: computeConfidence("investment", missing, candidate),
        sourceSpans,
        missing,
        ambiguities,
        source: "local",
        sourceText: trimmed,
      };
    }
  }

  const incomeToken = findTriggerToken(trimmed, INCOME_WORDS);
  const { category, keyword: categoryKeyword } = matchCategory(trimmed);

  const hasAmount = firstNumber !== undefined;
  const hasSignal = hasAmount || Boolean(category) || Boolean(incomeToken);

  if (hasAmount) {
    candidate.amount = firstNumber.value;
    sourceSpans.amount = firstNumber.raw;
  }
  if (category) {
    candidate.category = category;
    sourceSpans.category = categoryKeyword ?? category;
  }
  if (incomeToken) {
    candidate.type = "income";
    sourceSpans.type = incomeToken;
  } else if (hasSignal) {
    candidate.type = "expense";
  }

  const description = cleanDescription(trimmed, [firstNumber?.raw, dateRaw, categoryKeyword, incomeToken]);
  if (description) {
    candidate.description = description;
    sourceSpans.description = description;
  }

  const kind: QuickAddKind = hasSignal ? "transaction" : "unknown";
  const missing = computeMissing(kind, candidate);

  return {
    kind,
    candidate,
    confidence: computeConfidence(kind, missing, candidate),
    sourceSpans,
    missing,
    ambiguities,
    source: "local",
    sourceText: trimmed,
  };
}

/**
 * Parses free-form quick-add text into a structured, never-thrown `ParseResult`.
 * Runs 100% locally — no network, no ML — in well under 1ms.
 */
export function parseQuickAdd(text: string, today: Date = new Date()): ParseResult {
  try {
    return parseInternal(text, today);
  } catch {
    return emptyResult(text);
  }
}
