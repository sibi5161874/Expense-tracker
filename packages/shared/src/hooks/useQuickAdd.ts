import { useCallback, useRef, useState } from "react";
import { refineWithLLM } from "../logic/quickAddLLM";
import { parseQuickAdd } from "../logic/quickAddParser";
import { mergeUntouchedFields } from "../logic/quickAddPipeline";
import type { ParseResult } from "../schemas/quickAdd.schema";

export interface UseQuickAddOptions {
  isOnline: boolean;
  getApiKey: () => string | undefined;
  model?: string;
  today?: Date;
}

export interface QuickAddParseOptions {
  /** Field names the user has NOT started editing since `parse` was called — only these
   * may be overwritten once the LLM refinement arrives. Omit when nothing has been
   * edited yet (the dialog just opened), which lets the refinement apply in full. */
  untouchedFields?: string[];
}

export interface UseQuickAddResult {
  parse: (text: string, options?: QuickAddParseOptions) => void;
  result: ParseResult | null;
  isParsing: boolean;
  usedLLM: boolean;
  reset: () => void;
}

/**
 * Drives the quick-add confirm dialog: `parse` sets the local result synchronously so
 * the dialog opens instantly, then kicks off a Groq refinement in the background when
 * online with a key. The refinement only ever improves fields the user hasn't started
 * editing — it never throws and never blocks on the network.
 */
export function useQuickAdd(options: UseQuickAddOptions): UseQuickAddResult {
  const [result, setResult] = useState<ParseResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [usedLLM, setUsedLLM] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setResult(null);
    setIsParsing(false);
    setUsedLLM(false);
  }, []);

  const parse = useCallback(
    (text: string, parseOptions?: QuickAddParseOptions) => {
      abortRef.current?.abort();

      const local = parseQuickAdd(text, options.today);
      setResult(local);
      setUsedLLM(false);

      const apiKey = options.getApiKey();
      if (!options.isOnline || !apiKey) {
        setIsParsing(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsParsing(true);

      refineWithLLM(text, local, { apiKey, model: options.model, signal: controller.signal })
        .then((refined) => {
          if (!refined || controller.signal.aborted) return;
          setResult((current) => mergeUntouchedFields(current ?? local, refined, parseOptions?.untouchedFields));
          setUsedLLM(true);
        })
        .catch(() => {
          // refineWithLLM never throws; stay defensive so a pipeline change can't
          // regress this into an unhandled rejection.
        })
        .finally(() => {
          if (abortRef.current === controller) {
            setIsParsing(false);
          }
        });
    },
    [options]
  );

  return { parse, result, isParsing, usedLLM, reset };
}
