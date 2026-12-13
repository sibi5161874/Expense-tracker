import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { cn } from "@/lib/cn";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

const SHIMMER_MS = 1300;

/**
 * Placeholder block with a soft highlight sweeping left to right (transform only). Size it to
 * the exact geometry of the content it stands in for. Static under Reduce Motion.
 */
export function Skeleton({ className, style }: { className?: string; style?: ViewStyle }) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const [width, setWidth] = useState(0);
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion || width === 0) return;
    const loop = Animated.loop(
      Animated.timing(sweep, { toValue: 1, duration: SHIMMER_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [sweep, reducedMotion, width]);

  const bandWidth = Math.max(width * 0.6, 80);
  const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-bandWidth, width] });
  const highlightOpacity = theme.mode === "dark" ? 0.06 : 0.55;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      importantForAccessibility="no-hide-descendants"
      className={cn("overflow-hidden rounded-md", className)}
      style={[{ backgroundColor: theme.surfaceContainerHigh }, style]}
    >
      {!reducedMotion && width > 0 && (
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, width: bandWidth, transform: [{ translateX }] }}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="skeleton-band" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={highlightOpacity} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#skeleton-band)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/** Matches a transaction / holding row: 40dp icon badge, two text lines, trailing amount. */
export function SkeletonListRow() {
  return (
    <View className="min-h-[64px] flex-row items-center gap-3 px-4 py-3">
      <Skeleton className="h-10 w-10 rounded-icon-badge" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-3.5 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </View>
      <Skeleton className="h-4 w-16" />
    </View>
  );
}

/** Matches a primary Stitch card: label, hero figure, supporting line. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <View className="gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
      <Skeleton className="h-3.5 w-1/3" />
      <Skeleton className="h-8 w-1/2" />
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={index === lines - 1 ? "h-3 w-2/5" : "h-3 w-4/5"} />
      ))}
    </View>
  );
}

/** A grouped list card of `rows` skeleton rows separated by hairlines. */
export function SkeletonList({ rows = 5 }: { rows?: number }) {
  const { theme } = useTheme();
  return (
    <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={index > 0 ? { borderTopWidth: 1, borderTopColor: theme.outlineVariant } : undefined}>
          <SkeletonListRow />
        </View>
      ))}
    </View>
  );
}
