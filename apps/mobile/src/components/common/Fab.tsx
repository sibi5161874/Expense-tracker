import type { ReactNode } from "react";
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { usePressScale } from "@/theme/usePressScale";

type FabVariant = "primary" | "surface" | "tonal";

interface FabProps extends Omit<PressableProps, "style"> {
  icon: ReactNode;
  /** Extended FAB: pill with label next to icon */
  label?: ReactNode;
  variant?: FabVariant;
  style?: StyleProp<ViewStyle>;
}

const BACKGROUND: Record<FabVariant, "primary" | "surfaceContainerHigh" | "primaryContainer"> = {
  primary: "primary",
  surface: "surfaceContainerHigh",
  tonal: "primaryContainer",
};

/** Stitch quick-add button: 48dp emerald circle (pill when labelled), flat with a faint
 * same-colour ring instead of a drop shadow. */
export function Fab({
  icon,
  label,
  variant = "primary",
  style,
  ...props
}: FabProps) {
  const { theme } = useTheme();
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();
  const size = label ? 52 : 48;
  const backgroundColor = theme[BACKGROUND[variant]];

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="button"
        onPressIn={(e) => {
          onPressIn();
          props.onPressIn?.(e);
        }}
        onPressOut={(e) => {
          onPressOut();
          props.onPressOut?.(e);
        }}
        style={[
          {
            height: size,
            minWidth: size,
            borderRadius: 9999,
            paddingHorizontal: label ? 20 : 0,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            backgroundColor,
            borderWidth: 1,
            borderColor: `${backgroundColor}33`,
          },
          style,
        ]}
        {...props}
      >
        {icon}
        {label}
      </Pressable>
    </Animated.View>
  );
}
