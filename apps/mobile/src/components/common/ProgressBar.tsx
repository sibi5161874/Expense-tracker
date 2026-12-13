import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { useThemeColor } from "@/lib/colors";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

interface ProgressBarProps {
  /** 0-100 */
  value: number;
  /** Overrides the primary fill (status colours for goals and budgets). */
  color?: string;
  /** Track height in dp. Stitch uses 6 for goals and 4 inside dense rows. */
  height?: number;
  accessibilityLabel?: string;
}

const revealEasing = Easing.bezier(motion.reveal.x1, motion.reveal.y1, motion.reveal.x2, motion.reveal.y2);

/** Flat rounded track; the fill grows with scaleX anchored at the left edge (transformOrigin),
 * never a width animation, over 250ms on the Stitch reveal curve. */
export function ProgressBar({ value, color, height = 6, accessibilityLabel }: ProgressBarProps) {
  const primary = useThemeColor("primary");
  const track = useThemeColor("surfaceContainerHigh");
  const reducedMotion = usePrefersReducedMotion();
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const target = clamped / 100;
    if (reducedMotion) {
      progress.setValue(target);
      return;
    }
    Animated.timing(progress, {
      toValue: target,
      duration: motion.duration.chart,
      easing: revealEasing,
      useNativeDriver: true,
    }).start();
  }, [clamped, reducedMotion, progress]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      className="overflow-hidden rounded-full"
      style={{ height, backgroundColor: track }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          borderRadius: 9999,
          backgroundColor: color ?? primary,
          transformOrigin: "left",
          transform: [{ scaleX: progress }],
        }}
      />
    </View>
  );
}
