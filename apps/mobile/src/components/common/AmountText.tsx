import { useCallback } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { formatINR, formatCompactCurrency } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { cn } from "@/lib/cn";
import { MASKED_AMOUNT, usePrivacy } from "@/lib/privacy";
import type { TypographyVariant } from "@/theme/tokens";

type AmountSign = "positive" | "negative" | "neutral";

export interface AmountTextProps {
  value: number;
  /** Color by the numeric sign. Ignored when `sign` is set. */
  colorBySign?: boolean;
  /** Force a color independent of the numeric sign (e.g. income stored as a positive number). */
  sign?: AmountSign;
  /** Prefix "+" on positive values (changes, P&L). */
  showPlus?: boolean;
  /** Compact Indian notation: ₹48.72L, ₹1.24 Cr. */
  compact?: boolean;
  /** Hero figures use the Crimson Pro display scale instead of Source Code Pro. */
  variant?: TypographyVariant;
  className?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/** ₹48,72,450 for whole rupees (no trailing .00), ₹1,234.50 otherwise; compact on request. */
export function formatSmartINR(value: number, compact = false): string {
  if (compact) return formatCompactCurrency(value, "INR");
  if (Math.abs(value % 1) < 0.005) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  }
  return formatINR(value);
}

/** Formatter that honours Incognito masking, for amounts built into longer strings. */
export function useMoneyFormatter(): (value: number, compact?: boolean) => string {
  const { masked } = usePrivacy();
  return useCallback(
    (value: number, compact = false) => (masked ? MASKED_AMOUNT : formatSmartINR(value, compact)),
    [masked]
  );
}

const SIGN_CLASS: Record<AmountSign, string | undefined> = {
  positive: "text-success",
  negative: "text-destructive",
  neutral: undefined,
};

function signOf(value: number): AmountSign {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "neutral";
}

/** Every rendered rupee amount goes through this: tabular mono digits, Incognito masking. */
export function AmountText({
  value,
  colorBySign = true,
  sign,
  showPlus = false,
  compact = false,
  variant,
  className,
  style,
  numberOfLines = 1,
}: AmountTextProps) {
  const { masked } = usePrivacy();
  const resolvedSign = sign ?? (colorBySign ? signOf(value) : "neutral");
  const prefix = showPlus && value > 0 ? "+" : "";
  const text = masked ? MASKED_AMOUNT : `${prefix}${formatSmartINR(value, compact)}`;

  return (
    <AppText
      variant={variant}
      mono={!variant}
      numberOfLines={numberOfLines}
      accessibilityLabel={masked ? "Amount hidden" : undefined}
      className={cn(SIGN_CLASS[resolvedSign], className)}
      style={style}
    >
      {text}
    </AppText>
  );
}
