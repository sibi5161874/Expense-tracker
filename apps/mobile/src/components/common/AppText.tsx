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

type Weight = "regular" | "medium" | "semibold" | "bold";

const WEIGHT_BY_CLASS: Record<string, Weight> = {
  "font-thin": "regular",
  "font-extralight": "regular",
  "font-light": "regular",
  "font-normal": "regular",
  "font-medium": "medium",
  "font-semibold": "semibold",
  "font-bold": "bold",
  "font-extrabold": "bold",
  "font-black": "bold",
};

const WEIGHT_BY_VALUE: Record<string, Weight> = {
  "500": "medium",
  "600": "semibold",
  "700": "bold",
  "800": "bold",
  "900": "bold",
  bold: "bold",
};

const INTER: Record<Weight, string> = {
  regular: fontFamily.regular,
  medium: fontFamily.medium,
  semibold: fontFamily.semibold,
  bold: fontFamily.bold,
};

const MONO: Record<Weight, string> = {
  regular: fontFamily.mono,
  medium: fontFamily.mono,
  semibold: fontFamily.monoSemibold,
  bold: fontFamily.monoSemibold,
};

const TABULAR: TextStyle["fontVariant"] = ["tabular-nums", "lining-nums"];

/** Last `font-*` weight utility in the className wins, as in Tailwind. */
function weightFromClassName(className: string | undefined): Weight | undefined {
  if (!className) return undefined;
  let found: Weight | undefined;
  for (const token of className.split(/\s+/)) {
    const weight = WEIGHT_BY_CLASS[token];
    if (weight) found = weight;
  }
  return found;
}

function weightFromStyle(style: TextStyle | undefined): Weight | undefined {
  if (style?.fontWeight === undefined) return undefined;
  return WEIGHT_BY_VALUE[String(style.fontWeight)] ?? "regular";
}

function defaultWeightForFamily(family: string | undefined): Weight {
  if (family === fontFamily.monoSemibold) return "semibold";
  if (family === fontFamily.mono) return "medium";
  return "regular";
}

interface BaseProps extends AppTextProps {
  classWeight?: Weight;
}

/**
 * Static font files ignore `fontWeight` on Android, so a `font-semibold` would silently
 * render Regular. The weight (from className or style) is resolved to the matching font
 * file and `fontWeight` is reset so iOS and web don't synthesize a fake bold on top.
 * The style array is never flattened into the rendered prop: on web NativeWind's className
 * styles are CSS-class objects, and merging them with inline styles drops inline colours.
 */
function AppTextBase({ variant, mono = false, classWeight, style, ...props }: BaseProps) {
  const variantStyle = variant ? typography[variant] : undefined;
  const inline = StyleSheet.flatten(style) as TextStyle | undefined;
  const explicitFamily = typeof inline?.fontFamily === "string" ? inline.fontFamily : undefined;
  const requestedFamily = explicitFamily ?? variantStyle?.family;

  const isMono = mono || (requestedFamily?.startsWith("SourceCodePro") ?? false);
  const isDisplay = requestedFamily?.startsWith("CrimsonPro") ?? false;
  const weight = weightFromStyle(inline) ?? classWeight;

  const base: TextStyle | undefined = variantStyle
    ? {
        fontSize: variantStyle.size,
        lineHeight: variantStyle.lineHeight,
        letterSpacing: variantStyle.letterSpacing,
        fontFamily: variantStyle.family,
      }
    : undefined;

  const overrides: TextStyle = {};
  const needsFamily = weight !== undefined || !requestedFamily || isMono;
  if (!isDisplay && needsFamily) {
    const resolvedWeight = weight ?? defaultWeightForFamily(requestedFamily);
    overrides.fontFamily = isMono ? MONO[resolvedWeight] : INTER[resolvedWeight];
    overrides.fontWeight = "normal";
  }
  if (isMono) overrides.fontVariant = TABULAR;

  return <Text {...props} style={[base, style, overrides]} />;
}

cssInterop(AppTextBase, { className: "style" });

/** Base text primitive: every screen composes on this rather than raw RN <Text>. */
export function AppText({ className, ...props }: AppTextProps) {
  return (
    <AppTextBase
      className={cn("text-foreground", className)}
      classWeight={weightFromClassName(className)}
      {...props}
    />
  );
}
