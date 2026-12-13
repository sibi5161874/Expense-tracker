import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

export interface RingSegment {
  key: string;
  label: string;
  /** Share 0-100. */
  pct: number;
  color: string;
  /** Right-hand legend value; defaults to the rounded percent. */
  trailing?: string;
}

const SIZE = 96;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const revealEasing = Easing.bezier(motion.reveal.x1, motion.reveal.y1, motion.reveal.x2, motion.reveal.y2);

/** Stitch dashboard donut: 96dp ring on a surface track with a mono centre label and a
 * dot legend. The ring fades and rotates in over 250ms (transform and opacity only). */
export function RingBreakdown({ segments, center }: { segments: RingSegment[]; center: ReactNode }) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const reveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      reveal.setValue(1);
      return;
    }
    Animated.timing(reveal, { toValue: 1, duration: motion.duration.chart, easing: revealEasing, useNativeDriver: true }).start();
  }, [reducedMotion, reveal]);

  let offset = 0;
  const arcs = segments.map((segment) => {
    const length = (segment.pct / 100) * CIRCUMFERENCE;
    const arc = { ...segment, length, offset };
    offset += length;
    return arc;
  });

  const rotate = reveal.interpolate({ inputRange: [0, 1], outputRange: ["-120deg", "-90deg"] });

  return (
    <View className="flex-row items-center gap-5">
      <View style={{ width: SIZE, height: SIZE }} className="items-center justify-center">
        <Animated.View style={{ position: "absolute", opacity: reveal, transform: [{ rotate }] }}>
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.surfaceContainer} strokeWidth={STROKE} fill="none" />
            {arcs.map((arc) => (
              <Circle
                key={arc.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                stroke={arc.color}
                strokeWidth={STROKE}
                fill="none"
                strokeDasharray={`${arc.length} ${CIRCUMFERENCE}`}
                strokeDashoffset={-arc.offset}
              />
            ))}
          </Svg>
        </Animated.View>
        {center}
      </View>
      <View className="flex-1 gap-2">
        {segments.map((segment) => (
          <View
            key={segment.key}
            className="flex-row items-center justify-between gap-2"
            accessible
            accessibilityLabel={`${segment.label} ${segment.trailing ?? `${segment.pct} percent`}`}
          >
            <View className="flex-1 flex-row items-center gap-2">
              <View className="size-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
              <AppText variant="bodyMd" numberOfLines={1} className="flex-1">
                {segment.label}
              </AppText>
            </View>
            <AppText variant="monoSm">{segment.trailing ?? `${segment.pct}%`}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}
