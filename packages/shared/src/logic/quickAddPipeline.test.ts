import { describe, it, expect, vi, afterEach } from "vitest";
import { runQuickAddPipeline, mergeUntouchedFields } from "./quickAddPipeline";
import { parseQuickAdd } from "./quickAddParser";
import type { ParseResult } from "../schemas/quickAdd.schema";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("runQuickAddPipeline", () => {
  it("returns the local result immediately when offline", async () => {
    const outcome = await runQuickAddPipeline("40 puffs", { isOnline: false, apiKey: "gsk_test" });
    expect(outcome.usedLLM).toBe(false);
    expect(outcome.result.source).toBe("local");
  });

  it("returns the local result when no API key is configured", async () => {
    const outcome = await runQuickAddPipeline("40 puffs", { isOnline: true });
    expect(outcome.usedLLM).toBe(false);
    expect(outcome.result.source).toBe("local");
  });

  it("uses the LLM refinement when online with a key and Groq succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  kind: "transaction",
                  candidate: { category: "Food & Dining" },
                  confidence: 0.95,
                  missing: [],
                  reasoning: "matched category",
                }),
              },
            },
          ],
        }),
      })
    );
    const outcome = await runQuickAddPipeline("40 puffs", { isOnline: true, apiKey: "gsk_test" });
    expect(outcome.usedLLM).toBe(true);
    expect(outcome.result.source).toBe("merged");
  });

  it("falls back to the local result when Groq fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const outcome = await runQuickAddPipeline("40 puffs", { isOnline: true, apiKey: "gsk_test" });
    expect(outcome.usedLLM).toBe(false);
    expect(outcome.result.source).toBe("local");
  });
});

describe("mergeUntouchedFields", () => {
  const current: ParseResult = {
    ...parseQuickAdd("40 puffs"),
    candidate: { amount: 40, description: "puffs edited by user" },
  };
  const refined: ParseResult = {
    kind: "transaction",
    candidate: { amount: 40, description: "snacks", category: "Food & Dining" },
    confidence: 0.9,
    sourceSpans: {},
    missing: [],
    ambiguities: [],
    source: "merged",
    sourceText: "40 puffs",
  };

  it("applies the refined result in full when nothing is marked untouched", () => {
    const merged = mergeUntouchedFields(current, refined, undefined);
    expect(merged.candidate.description).toBe("snacks");
  });

  it("preserves a user-edited field and only updates untouched ones", () => {
    const merged = mergeUntouchedFields(current, refined, ["category"]);
    expect(merged.candidate.description).toBe("puffs edited by user");
    expect(merged.candidate.category).toBe("Food & Dining");
  });
});
