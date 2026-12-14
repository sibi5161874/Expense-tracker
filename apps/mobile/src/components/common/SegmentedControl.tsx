import { useEffect, useRef, useState } from "react";
import { Animated, Easing, type LayoutChangeEvent, Pressable, View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

export interface SegmentedControlOption {
  value: string;
  label: string;
}

const TRACK_PADDING = 4;

/** Stitch segmented control: plum pill slides between options on a tinted track. */
export function SegmentedControl({
  options,
  value,
  onChange,
  size = "default",
}: {
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  size?: "sm" | "default";
}) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);

  const activeIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const segmentWidth = containerWidth > 0 ? (containerWidth - TRACK_PADDING * 2) / Math.max(options.length, 1) : 0;
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const toValue = activeIndex * segmentWidth;
    if (reducedMotion) {
      translateX.setValue(toValue);
      return;
    }
    Animated.timing(translateX, {
      toValue,
      duration: motion.duration.fast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeIndex, segmentWidth, translateX, reducedMotion]);

  const height = size === "sm" ? 40 : 44;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setContainerWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
      className="flex-row items-center rounded-full border"
      style={{
        height,
        padding: TRACK_PADDING,
        borderColor: theme.border,
        backgroundColor: theme.surfaceContainer,
      }}
    >
      {segmentWidth > 0 && (
        <Animated.View
          style={{
            position: "absolute",
            left: TRACK_PADDING,
            top: TRACK_PADDING,
            bottom: TRACK_PADDING,
            width: segmentWidth,
            borderRadius: 9999,
            backgroundColor: theme.secondary,
            transform: [{ translateX }],
          }}
        />
      )}

      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className="h-full flex-1 items-center justify-center rounded-full"
            style={{ paddingHorizontal: size === "sm" ? 4 : 12 }}
          >
            <AppText
              className={active ? "text-sm font-semibold" : "text-sm font-medium"}
              style={{ color: active ? theme.onSecondary : theme.mutedForeground }}
              numberOfLines={1}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
