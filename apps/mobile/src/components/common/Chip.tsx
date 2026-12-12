import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  activeColor?: string;
  activeTextColor?: string;
}

/**
 * Material 3 Filter Chip Component.
 * - Solid high-contrast active styling with unmistakable vibrant background.
 * - Inactive state with crisp border and high-contrast foreground text.
 * - Guaranteed cross-platform text visibility on both mobile devices and React Native Web.
 */
export function Chip({
  label,
  selected,
  onPress,
  icon,
}: ChipProps) {
  const { theme } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className="h-9 min-h-[36px] flex-row items-center gap-1.5 rounded-md px-3 border"
      style={{
        backgroundColor: selected ? theme.primary : theme.card,
        borderColor: selected ? theme.primary : theme.border,
      }}
    >
      {icon}
      <AppText
        className="text-xs"
        style={{
          color: selected ? theme.onPrimary : theme.foreground,
          fontWeight: selected ? "700" : "500",
        }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
