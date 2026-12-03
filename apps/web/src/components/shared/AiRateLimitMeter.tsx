'use client';

import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { GroqRateLimitUsage } from '@repo/shared/logic';

interface AiRateLimitMeterProps {
  usage?: GroqRateLimitUsage | null;
}

type MeterTone = 'normal' | 'warning' | 'critical';

const TONE_INDICATOR_CLASS: Record<MeterTone, string> = {
  normal: 'bg-primary',
  warning: 'bg-warning',
  critical: 'bg-destructive',
};

function toneFor(remaining: number | null, limit: number | null): MeterTone {
  if (remaining === null || limit === null || limit <= 0) return 'normal';
  const ratio = remaining / limit;
  if (ratio <= 0.1) return 'critical';
  if (ratio <= 0.25) return 'warning';
  return 'normal';
}

function MeterBar({
  label,
  remaining,
  limit,
  resetSeconds,
}: {
  label: string;
  remaining: number | null | undefined;
  limit: number | null | undefined;
  resetSeconds: number | null | undefined;
}) {
  const hasData = remaining !== null && remaining !== undefined && limit !== null && limit !== undefined && limit > 0;
  const percentLeft = hasData ? Math.max(0, Math.min(100, (remaining / limit) * 100)) : 0;
  const tone = toneFor(remaining ?? null, limit ?? null);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono tabular-nums text-foreground">
          {hasData ? `${remaining.toLocaleString('en-IN')} / ${limit.toLocaleString('en-IN')}` : '—'}
          {hasData && resetSeconds ? ` · ${resetSeconds}s` : ''}
        </span>
      </div>
      <Progress
        value={percentLeft}
        className="h-1.5"
        indicatorClassName={cn(
          'transition-transform duration-150 ease-out motion-reduce:transition-none',
          TONE_INDICATOR_CLASS[tone]
        )}
      />
    </div>
  );
}

/** Two-dimension Groq rate-limit meter: progress bars that deplete as `requests`/`tokens`
 * remaining drop, shifting from the primary accent to warning (<=25% left) to destructive
 * (<=10% left) — same semantic tokens the rest of the app uses for budget/limit proximity. */
export function AiRateLimitMeter({ usage }: AiRateLimitMeterProps) {
  return (
    <div className="space-y-2 border-t border-border/60 bg-muted/30 px-3 py-2">
      <MeterBar
        label="Requests"
        remaining={usage?.requests_remaining}
        limit={usage?.requests_limit}
        resetSeconds={usage?.requests_reset_seconds}
      />
      <MeterBar
        label="Tokens"
        remaining={usage?.tokens_remaining}
        limit={usage?.tokens_limit}
        resetSeconds={usage?.tokens_reset_seconds}
      />
    </div>
  );
}
