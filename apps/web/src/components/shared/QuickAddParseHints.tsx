'use client';

import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface QuickAddParseHintsProps {
  sourceText: string;
  ambiguities?: Array<{ field: string; reason: string; alternatives?: string[] }>;
  usedLLM?: boolean;
  reasoning?: string;
}

/** Shown under the dialog title when a Transaction/Investment/Cashbook form was opened
 * from quick-add — tells the user what text produced this pre-fill and flags anything
 * the parser wasn't sure about, so they know what to double-check before saving. */
export function QuickAddParseHints({ sourceText, ambiguities, usedLLM, reasoning }: QuickAddParseHintsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      <Badge variant="outline" className="font-normal text-muted-foreground">
        Parsed from &ldquo;{sourceText}&rdquo;
      </Badge>
      {usedLLM && (
        <Badge variant="accent2" className="gap-1 font-normal" title={reasoning}>
          <Sparkles className="size-3" />
          Refined by AI
        </Badge>
      )}
      {ambiguities?.map((a) => (
        <Badge
          key={a.field}
          variant="outline"
          className="border-amber-400/60 font-normal text-amber-700 dark:text-amber-400"
        >
          {a.field}: also saw {a.alternatives?.join(', ') ?? 'another value'}
        </Badge>
      ))}
    </div>
  );
}
