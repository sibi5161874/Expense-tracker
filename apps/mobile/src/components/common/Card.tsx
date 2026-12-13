import { View, type ViewProps } from "react-native";
import { cn } from "@/lib/cn";

export type CardVariant = "elevated" | "filled" | "outlined" | "nested";

interface CardProps extends ViewProps {
  variant?: CardVariant;
  className?: string;
}

/** Stitch cards are flat: surface fill plus a 1px outline-variant hairline, never a shadow.
 * Primary cards use the 24dp radius and 20dp padding; nested cards 16dp and 16dp. */
const VARIANT_CLASSES: Record<CardVariant, string> = {
  elevated: "rounded-card border border-outline-variant bg-surface-container-lowest p-5",
  outlined: "rounded-card border border-outline-variant bg-surface-container-lowest p-5",
  filled: "rounded-card bg-surface-container-low p-5",
  nested: "rounded-nested border border-outline-variant bg-surface-container-low p-4",
};

export function Card({ variant = "elevated", className, ...props }: CardProps) {
  return <View className={cn(VARIANT_CLASSES[variant], className)} {...props} />;
}
