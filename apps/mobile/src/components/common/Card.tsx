import { View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/lib/cn";

export type CardVariant = "elevated" | "filled" | "outlined";

interface CardProps extends ViewProps {
  variant?: CardVariant;
  className?: string;
}

/**
 * Material 3 Card Component.
 * - Elevated: flat card surface with a 1px hairline border and no drop shadow.
 * - Filled: Resting on surface-container-highest with no shadow.
 * - Outlined: Clean outline-variant border on surface with no shadow.
 * - Standard 16dp radius (`rounded-2xl`).
 */
export function Card({
  variant = "elevated",
  className,
  style,
  ...props
}: CardProps) {
  const { theme } = useTheme();

  const isElevated = variant === "elevated";
  const isFilled = variant === "filled";
  const isOutlined = variant === "outlined";

  return (
    <View
      className={cn(
        "rounded-2xl p-4",
        isElevated && "bg-card",
        isFilled && "bg-surface-container-highest",
        isOutlined && "bg-card border border-outline-variant/60",
        className
      )}
      style={[
        isElevated && {
          borderWidth: 1,
          borderColor: theme.border,
        },
        isFilled && {
          backgroundColor: theme.surfaceContainerHighest || theme.card,
        },
        isOutlined && {
          borderColor: theme.outlineVariant ? `${theme.outlineVariant}66` : theme.border,
        },
        style,
      ]}
      {...props}
    />
  );
}
