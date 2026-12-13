import type { ReactNode } from "react";
import { Animated, Pressable } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { usePressScale } from "@/theme/usePressScale";

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  /** Overrides the plum selected fill, e.g. for type-coloured filters. */
  activeColor?: string;
  activeTextColor?: string;
}

/** Stitch filter chip: plum fill when selected, white card with hairline border otherwise. */
export function Chip({ label, selected, onPress, icon, activeColor, activeTextColor }: ChipProps) {
  const { theme } = useTheme();
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();

  const background = selected ? activeColor ?? theme.secondary : theme.card;
  const border = selected ? activeColor ?? theme.secondary : theme.border;
  const textColor = selected ? activeTextColor ?? theme.onSecondary : theme.foreground;

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        hitSlop={{ top: 4, bottom: 4 }}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        className="h-9 flex-row items-center gap-1.5 rounded-full border px-4"
        style={{ backgroundColor: background, borderColor: border }}
      >
        {icon}
        <AppText className="text-sm font-medium" style={{ color: textColor }} numberOfLines={1}>
          {label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}
