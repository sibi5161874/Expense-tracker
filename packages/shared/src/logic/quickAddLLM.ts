import { QUICK_ADD_JSON_SCHEMA, type ParseResult, type QuickAddCandidate } from "../schemas/quickAdd.schema";

export type RefineOptions = {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
};

const DEFAULT_MODEL = "openai/gpt-oss-20b";
const DEFAULT_TIMEOUT_MS = 10_000;

const SYSTEM_PROMPT =
  'You extract structured finance data from a user\'s free-form line. Return ONLY the JSON schema. Never invent an amount — if unclear, set it to null and list "amount" in missing. Resolve "today"/"yesterday" relative to the current date in the user\'s timezone (Asia/Kolkata if unknown). Detect investments when the line names an action (bought/sold/dividend) plus a symbol. For transaction lines, choose type=expense unless the line says received/salary/got/earned. Provide a one-sentence reasoning string explaining which words mapped to which fields.';

interface RawLLMResponse {
  kind?: string;
  candidate?: Record<string, unknown>;
  confidence?: number;
  missing?: string[];
  reasoning?: string;
}

function toCandidate(raw: Record<string, unknown> | undefined): QuickAddCandidate {
  if (!raw) return {};
  const candidate: QuickAddCandidate = {};
  const assign = <K extends keyof QuickAddCandidate>(key: K, value: unknown) => {
    if (value === null || value === undefined) return;
    candidate[key] = value as QuickAddCandidate[K];
  };
  assign("type", raw.type);
  assign("amount", typeof raw.amount === "number" ? raw.amount : undefined);
  assign("description", raw.description);
  assign("category", raw.category);
  assign("date", raw.date);
  assign("action", raw.action);
  assign("symbol", raw.symbol);
  assign("quantity", typeof raw.quantity === "number" ? raw.quantity : undefined);
  assign("price", typeof raw.price === "number" ? raw.price : undefined);
  assign("fees", typeof raw.fees === "number" ? raw.fees : undefined);
  assign("counterparty", raw.counterparty);
  return candidate;
}

/**
 * Calls Groq to refine the local parse. Returns `null` on ANY failure (non-2xx, timeout,
 * malformed JSON, schema violation) — the caller always has the local result to fall back
 * to, so this never throws and never blocks the quick-add flow.
 */
export async function refineWithLLM(
  text: string,
  localResult: ParseResult,
  opts: RefineOptions
): Promise<ParseResult | null> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  opts.signal?.addEventListener("abort", onExternalAbort);
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: opts.model ?? DEFAULT_MODEL,
        temperature: 0.3,
        max_tokens: 300,
        response_format: { type: "json_schema", json_schema: QUICK_ADD_JSON_SCHEMA },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const body = (await response.json()) as ChatCompletionBody;
    const content = body?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;

    const parsed: RawLLMResponse = JSON.parse(content);
    if (!parsed.kind || !parsed.candidate || typeof parsed.confidence !== "number") return null;

    const llmResult: ParseResult = {
      kind: parsed.kind as ParseResult["kind"],
      candidate: toCandidate(parsed.candidate),
      confidence: Math.max(0, Math.min(1, parsed.confidence)),
      sourceSpans: {},
      missing: Array.isArray(parsed.missing) ? parsed.missing : [],
      ambiguities: [],
      source: "llm",
      sourceText: text,
      reasoning: parsed.reasoning,
    };

    return mergeLLMWithLocal(localResult, llmResult);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    opts.signal?.removeEventListener("abort", onExternalAbort);
  }
}

const AMOUNT_OVERRIDE_THRESHOLD = 0.05;
const AMOUNT_OVERRIDE_CONFIDENCE = 0.9;

/**
 * Merges an LLM refinement onto the local parse. `amount` and `symbol` are protected:
 * the LLM can only override a confidently-parsed local value if its own confidence is
 * ≥0.9, its reasoning explicitly calls out that field as wrong, and the new value differs
 * by more than 5% — this is the guard that keeps a hallucinated amount from silently
 * replacing a number the user actually typed.
 */
export function mergeLLMWithLocal(local: ParseResult, llm: ParseResult): ParseResult {
  const reasoning = llm.reasoning?.toLowerCase() ?? "";
  const candidate: QuickAddCandidate = { ...local.candidate };

  const canOverrideProtectedField = (field: "amount" | "symbol", localValue: number | string | undefined) => {
    if (localValue === undefined) return true;
    if (llm.confidence < AMOUNT_OVERRIDE_CONFIDENCE) return false;
    if (!reasoning.includes(field)) return false;
    const llmValue = llm.candidate[field];
    if (llmValue === undefined) return false;
    if (field === "amount" && typeof localValue === "number" && typeof llmValue === "number") {
      const diff = Math.abs(llmValue - localValue) / Math.max(localValue, 1);
      return diff > AMOUNT_OVERRIDE_THRESHOLD;
    }
    return localValue !== llmValue;
  };

  if (canOverrideProtectedField("amount", local.candidate.amount) && llm.candidate.amount !== undefined) {
    candidate.amount = llm.candidate.amount;
  }
  if (canOverrideProtectedField("symbol", local.candidate.symbol) && llm.candidate.symbol !== undefined) {
    candidate.symbol = llm.candidate.symbol;
  }

  const otherFields: Array<keyof QuickAddCandidate> = [
    "type", "description", "category", "date", "action", "quantity", "price", "fees", "counterparty",
  ];
  for (const field of otherFields) {
    const llmValue = llm.candidate[field];
    if (llmValue === undefined) continue;
    if (llm.confidence >= local.confidence) {
      candidate[field] = llmValue as never;
    }
  }

  const missing = local.missing.filter((field) => llm.missing.includes(field));
  const ambiguities = [...local.ambiguities, ...llm.ambiguities];
  const kind = llm.confidence >= local.confidence ? llm.kind : local.kind;

  return {
    kind,
    candidate,
    confidence: Math.max(local.confidence, llm.confidence),
    sourceSpans: { ...llm.sourceSpans, ...local.sourceSpans },
    missing,
    ambiguities,
    source: "merged",
    sourceText: local.sourceText,
    reasoning: llm.reasoning,
  };
}

interface ChatCompletionBody {
  choices?: Array<{ message?: { content?: unknown } }>;
}
