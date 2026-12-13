import { StyleSheet, Text, type TextProps, type TextStyle } from "react-native";
import { cssInterop } from "nativewind";
import { cn } from "@/lib/cn";
import { fontFamily, typography, type TypographyVariant } from "@/theme/tokens";

export interface AppTextProps extends TextProps {
  className?: string;
  /** Stitch type scale. Omit for plain Inter body text sized by className. */
  variant?: TypographyVariant;
  /** Tabular, lining digits in Source Code Pro. Use for every amount, percentage and date. */
  mono?: boolean;
}

type FontWeightValue = NonNullable<TextStyle["fontWeight"]>;

const INTER_BY_WEIGHT: Record<string, string> = {
  "100": fontFamily.regular,
  "200": fontFamily.regular,
  "300": fontFamily.regular,
  "400": fontFamily.regular,
  normal: fontFamily.regular,
  "500": fontFamily.medium,
  "600": fontFamily.semibold,
  "700": fontFamily.bold,
  bold: fontFamily.bold,
  "800": fontFamily.bold,
  "900": fontFamily.bold,
};

const MONO_BY_WEIGHT: Record<string, string> = {
  "600": fontFamily.monoSemibold,
  "700": fontFamily.monoSemibold,
  "800": fontFamily.monoSemibold,
  "900": fontFamily.monoSemibold,
  bold: fontFamily.monoSemibold,
};

const TABULAR: TextStyle["fontVariant"] = ["tabular-nums", "lining-nums"];

/**
 * Static font files ignore `fontWeight` on Android, so a `font-semibold` className would
 * silently render Regular. Resolve the weight to the matching font file instead and drop
 * `fontWeight` so iOS doesn't synthesize a fake bold on top of it.
 */
function resolveFontFamily(weight: FontWeightValue | undefined, mono: boolean): string {
  const key = String(weight ?? "400");
  if (mono) return MONO_BY_WEIGHT[key] ?? fontFamily.mono;
  return INTER_BY_WEIGHT[key] ?? fontFamily.regular;
}

function AppTextBase({ variant, mono = false, style, ...props }: AppTextProps) {
  const variantStyle = variant ? typography[variant] : undefined;
  const flattened = StyleSheet.flatten(style) ?? {};
  const requestedFamily = flattened.fontFamily ?? variantStyle?.family;
  const isMono = mono || (requestedFamily?.startsWith("SourceCodePro") ?? false);
  const isDisplay = requestedFamily?.startsWith("CrimsonPro") ?? false;

  const base: TextStyle = variantStyle
    ? {
        fontSize: variantStyle.size,
        lineHeight: variantStyle.lineHeight,
        letterSpacing: variantStyle.letterSpacing,
        fontFamily: variantStyle.family,
      }
    : {};

  const resolved: TextStyle = { ...base, ...flattened };
  const needsWeightResolution = !variantStyle || flattened.fontWeight !== undefined;
  if (!isDisplay && (isMono || !flattened.fontFamily) && needsWeightResolution) {
    resolved.fontFamily = resolveFontFamily(flattened.fontWeight, isMono);
  }
  delete resolved.fontWeight;
  if (isMono) resolved.fontVariant = TABULAR;

  return <Text {...props} style={resolved} />;
}

cssInterop(AppTextBase, { className: "style" });

/** Base text primitive: every screen composes on this rather than raw RN <Text>. */
export function AppText({ className, ...props }: AppTextProps) {
  return <AppTextBase className={cn("text-foreground", className)} {...props} />;
}
