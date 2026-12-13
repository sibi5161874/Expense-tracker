import type { ReactNode } from "react";
import { ActivityIndicator, Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useThemeColor } from "@/lib/colors";
import { usePressScale } from "@/theme/usePressScale";
import { cn } from "@/lib/cn";

type Variant =
  | "default"
  | "primary"
  | "tonal"
  | "elevated"
  | "outline"
  | "secondary"
  | "text"
  | "ghost"
  | "destructive";
type Size = "sm" | "default" | "lg" | "icon";

const CONTAINER: Record<Variant, string> = {
  default: "bg-primary",
  primary: "bg-primary",
  tonal: "bg-primary-container",
  elevated: "border border-border bg-card",
  outline: "border border-border bg-card",
  secondary: "border border-primary bg-transparent",
  text: "bg-transparent",
  ghost: "bg-transparent",
  destructive: "bg-destructive",
};

const TEXT: Record<Variant, string> = {
  default: "text-primary-foreground font-semibold",
  primary: "text-primary-foreground font-semibold",
  tonal: "text-on-primary-container font-semibold",
  elevated: "text-foreground font-semibold",
  outline: "text-foreground font-semibold",
  secondary: "text-primary font-semibold",
  text: "text-primary font-semibold",
  ghost: "text-foreground font-medium",
  destructive: "text-white font-semibold",
};

/** Stitch: every button is a pill; 44dp minimum target even at the small size. */
const SIZE_CONFIG: Record<Size, { height: number; paddingHorizontal: number; textClass: string }> = {
  sm: { height: 44, paddingHorizontal: 16, textClass: "text-sm" },
  default: { height: 48, paddingHorizontal: 20, textClass: "text-[15px]" },
  lg: { height: 52, paddingHorizontal: 24, textClass: "text-base" },
  icon: { height: 48, paddingHorizontal: 0, textClass: "text-sm" },
};

interface ButtonProps extends Omit<PressableProps, "style"> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
  className?: string;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Pill button. Press feedback is the shared tactile scale + fade; disabled and loading
 * states dim to 50% and block presses. */
export function Button({
  variant = "default",
  size = "default",
  children,
  className,
  disabled,
  loading,
  leadingIcon,
  trailingIcon,
  style,
  onPressIn,
  onPressOut,
  ...props
}: ButtonProps) {
  const { animatedStyle, onPressIn: scaleIn, onPressOut: scaleOut } = usePressScale();
  const onFill = variant === "default" || variant === "primary" || variant === "destructive";
  const spinnerColor = useThemeColor(onFill ? "primaryForeground" : "primary");
  const isDisabled = disabled || loading;

  const isFlex1 = className?.includes("flex-1");
  const isWFull = className?.includes("w-full");
  const cfg = SIZE_CONFIG[size];

  return (
    <Animated.View
      style={[
        animatedStyle,
        isFlex1 ? { flex: 1 } : undefined,
        isWFull ? { width: "100%" } : undefined,
        { minHeight: cfg.height },
        style,
      ]}
      className={cn(isFlex1 && "flex-1", isWFull && "w-full")}
    >
      <Pressable
        disabled={isDisabled}
        onPressIn={(e) => {
          scaleIn();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scaleOut();
          onPressOut?.(e);
        }}
        style={[
          {
            minHeight: cfg.height,
            height: cfg.height,
            width: size === "icon" ? cfg.height : undefined,
            paddingHorizontal: cfg.paddingHorizontal,
            borderRadius: 9999,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
        className={cn(
          "flex-row items-center justify-center gap-2",
          (isFlex1 || isWFull) && "w-full",
          CONTAINER[variant],
          isDisabled && "opacity-50",
          className
        )}
        {...props}
      >
        {loading ? (
          <ActivityIndicator size="small" color={spinnerColor} />
        ) : (
          <>
            {leadingIcon}
            {typeof children === "string" ? (
              <AppText
                className={cn(cfg.textClass, TEXT[variant])}
                style={{ textAlign: "center" }}
                numberOfLines={1}
              >
                {children}
              </AppText>
            ) : (
              children
            )}
            {trailingIcon}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
