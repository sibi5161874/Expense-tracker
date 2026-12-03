import { parseQuickAdd } from "./quickAddParser";
import { refineWithLLM } from "./quickAddLLM";
import type { ParseResult, QuickAddCandidate } from "../schemas/quickAdd.schema";

export interface QuickAddPipelineOptions {
  isOnline: boolean;
  apiKey?: string;
  model?: string;
  today?: Date;
  signal?: AbortSignal;
}

export interface QuickAddPipelineOutcome {
  result: ParseResult;
  usedLLM: boolean;
}

/**
 * Runs the full quick-add pipeline: local parse first (always), then an online Groq
 * refinement attempt when a key is available. Never throws — an LLM failure silently
 * keeps the local result, so the user's confirm dialog always opens with something.
 */
export async function runQuickAddPipeline(
  text: string,
  options: QuickAddPipelineOptions
): Promise<QuickAddPipelineOutcome> {
  const local = parseQuickAdd(text, options.today);

  if (!options.isOnline || !options.apiKey) {
    return { result: local, usedLLM: false };
  }

  try {
    const refined = await refineWithLLM(text, local, {
      apiKey: options.apiKey,
      model: options.model,
      signal: options.signal,
    });
    if (refined) {
      return { result: refined, usedLLM: true };
    }
  } catch {
    // refineWithLLM already never throws, but stay defensive — a pipeline failure
    // must never block the quick-add flow.
  }

  return { result: local, usedLLM: false };
}

/**
 * Merges a refined result into the currently-displayed one, but only for fields the
 * user hasn't started editing in the confirm dialog yet (`untouchedFields`). Once the
 * user types into a field, a late-arriving refinement must never clobber their edit —
 * omitting `untouchedFields` means nothing has been edited yet, so the refined result
 * applies in full.
 */
export function mergeUntouchedFields(
  current: ParseResult,
  refined: ParseResult,
  untouchedFields?: string[]
): ParseResult {
  if (!untouchedFields) return refined;

  const candidate: QuickAddCandidate = { ...current.candidate };
  for (const field of untouchedFields) {
    const key = field as keyof QuickAddCandidate;
    const value = refined.candidate[key];
    if (value !== undefined) {
      candidate[key] = value as never;
    }
  }
  return { ...refined, candidate };
}
