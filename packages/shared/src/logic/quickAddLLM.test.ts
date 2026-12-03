import { describe, it, expect, vi, afterEach } from "vitest";
import { refineWithLLM, mergeLLMWithLocal } from "./quickAddLLM";
import { parseQuickAdd } from "./quickAddParser";
import type { ParseResult } from "../schemas/quickAdd.schema";

function mockGroqResponse(content: Record<string, unknown>) {
  return {
    ok: true,
    json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("refineWithLLM", () => {
  it("merges a successful Groq response onto the local result", async () => {
    const local = parseQuickAdd("spent 40 lunch");
    const fetchMock = vi.fn().mockResolvedValue(
      mockGroqResponse({
        kind: "transaction",
        candidate: { type: "expense", amount: 40, description: "lunch", category: "Food & Dining" },
        confidence: 0.95,
        missing: [],
        reasoning: "Matched 'lunch' to Food & Dining category.",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await refineWithLLM("spent 40 lunch", local, { apiKey: "gsk_test" });
    expect(result).not.toBeNull();
    expect(result?.source).toBe("merged");
    expect(result?.candidate.category).toBe("Food & Dining");
  });

  it("returns null on a 429 response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) }));
    const local = parseQuickAdd("40 puffs");
    const result = await refineWithLLM("40 puffs", local, { apiKey: "gsk_test" });
    expect(result).toBeNull();
  });

  it("returns null when the response content is not valid JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ choices: [{ message: { content: "not json" } }] }) })
    );
    const local = parseQuickAdd("40 puffs");
    const result = await refineWithLLM("40 puffs", local, { apiKey: "gsk_test" });
    expect(result).toBeNull();
  });

  it("returns null when the request is aborted within the timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      })
    );
    const local = parseQuickAdd("40 puffs");
    const result = await refineWithLLM("40 puffs", local, { apiKey: "gsk_test", timeoutMs: 10 });
    expect(result).toBeNull();
  });

  it("sends max_tokens 300 and temperature 0.3 in the request body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockGroqResponse({ kind: "transaction", candidate: {}, confidence: 0.5, missing: [], reasoning: "x" })
    );
    vi.stubGlobal("fetch", fetchMock);
    const local = parseQuickAdd("40 puffs");
    await refineWithLLM("40 puffs", local, { apiKey: "gsk_test" });

    const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
    expect(body.max_tokens).toBe(300);
    expect(body.temperature).toBe(0.3);
  });
});

describe("mergeLLMWithLocal — protected amount/symbol guard", () => {
  const baseLocal: ParseResult = {
    kind: "transaction",
    candidate: { amount: 40, type: "expense", description: "lunch" },
    confidence: 0.9,
    sourceSpans: { amount: "40" },
    missing: [],
    ambiguities: [],
    source: "local",
    sourceText: "40 lunch",
  };

  it("keeps the local amount when the LLM's confidence is low, even if it disagrees", () => {
    const llm: ParseResult = {
      kind: "transaction",
      candidate: { amount: 99 },
      confidence: 0.5,
      sourceSpans: {},
      missing: [],
      ambiguities: [],
      source: "llm",
      sourceText: "40 lunch",
      reasoning: "The amount looks wrong, should be 99.",
    };
    const merged = mergeLLMWithLocal(baseLocal, llm);
    expect(merged.candidate.amount).toBe(40);
  });

  it("overrides the local amount only when confidence >=0.9, reasoning flags it, and diff >5%", () => {
    const llm: ParseResult = {
      kind: "transaction",
      candidate: { amount: 99 },
      confidence: 0.95,
      sourceSpans: {},
      missing: [],
      ambiguities: [],
      source: "llm",
      sourceText: "40 lunch",
      reasoning: "The local amount is wrong — it should be 99, not 40.",
    };
    const merged = mergeLLMWithLocal(baseLocal, llm);
    expect(merged.candidate.amount).toBe(99);
    expect(merged.source).toBe("merged");
  });

  it("does not override when the diff is within 5%", () => {
    const llm: ParseResult = {
      kind: "transaction",
      candidate: { amount: 41 },
      confidence: 0.95,
      sourceSpans: {},
      missing: [],
      ambiguities: [],
      source: "llm",
      sourceText: "40 lunch",
      reasoning: "The amount is wrong, should be 41.",
    };
    const merged = mergeLLMWithLocal(baseLocal, llm);
    expect(merged.candidate.amount).toBe(40);
  });

  it("protects symbol the same way amount is protected", () => {
    const local: ParseResult = {
      ...baseLocal,
      candidate: { symbol: "RELIANCE" },
    };
    const llm: ParseResult = {
      kind: "investment",
      candidate: { symbol: "TCS" },
      confidence: 0.5,
      sourceSpans: {},
      missing: [],
      ambiguities: [],
      source: "llm",
      sourceText: "x",
      reasoning: "The symbol should be TCS.",
    };
    const merged = mergeLLMWithLocal(local, llm);
    expect(merged.candidate.symbol).toBe("RELIANCE");
  });

  it("fills an undefined local amount from the LLM without needing the guard", () => {
    const local: ParseResult = { ...baseLocal, candidate: { description: "lunch" } };
    const llm: ParseResult = {
      kind: "transaction",
      candidate: { amount: 40 },
      confidence: 0.4,
      sourceSpans: {},
      missing: [],
      ambiguities: [],
      source: "llm",
      sourceText: "x",
      reasoning: "",
    };
    const merged = mergeLLMWithLocal(local, llm);
    expect(merged.candidate.amount).toBe(40);
  });

  it("unions ambiguities and intersects missing fields", () => {
    const local: ParseResult = {
      ...baseLocal,
      missing: ["amount", "description"],
      ambiguities: [{ field: "amount", reason: "local ambiguity" }],
    };
    const llm: ParseResult = {
      kind: "transaction",
      candidate: {},
      confidence: 0.3,
      sourceSpans: {},
      missing: ["amount"],
      ambiguities: [{ field: "category", reason: "llm ambiguity" }],
      source: "llm",
      sourceText: "x",
      reasoning: "",
    };
    const merged = mergeLLMWithLocal(local, llm);
    expect(merged.missing).toEqual(["amount"]);
    expect(merged.ambiguities).toHaveLength(2);
  });
});
