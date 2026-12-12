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
 * - Elevated: Resting at Elevation Level 1 with subtle shadow & border in dark/AMOLED.
 * - Filled: Resting on surface-container-highest with no shadow.
 * - Outlined: Clean outline-variant border on surface with no shadow.
 * - Standard 16dp radius (`rounded-2xl`).
 */
export function Card({
  variant: _variant = "outlined",
  className,
  style,
  ...props
}: CardProps) {
  const { theme } = useTheme();

  return (
    <View
      className={cn("rounded-lg p-4 bg-card border border-border", className)}
      style={[
        {
          backgroundColor: theme.card,
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 8,
        },
        style,
      ]}
      {...props}
    />
  );
}
