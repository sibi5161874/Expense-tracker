import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

/** Stitch auth-callback screen: a 1.1s linear ring around the KashMap mark (spinSlow). */
export function AuthCallbackLoader({
  title = "Signing you in…",
  description = "Verifying your session",
}: {
  title?: string;
  description?: string;
}) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [spin, reducedMotion]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  return (
    <View
      className="flex-1 items-center justify-center px-4"
      style={{ backgroundColor: theme.background }}
      accessibilityRole="progressbar"
      accessibilityLabel={title}
    >
      <View className="mb-6 h-20 w-20 items-center justify-center">
        <Animated.View style={{ position: "absolute", transform: [{ rotate }] }}>
          <Svg width={80} height={80} viewBox="0 0 80 80" fill="none">
            <Circle cx="40" cy="40" r="36" stroke={theme.outlineVariant} strokeWidth="3" />
            <Path d="M40 4 A36 36 0 0 1 76 40" stroke={theme.primary} strokeWidth="3" strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primary }}>
          <AppText variant="headlineMd" style={{ color: theme.onPrimary }}>
            K
          </AppText>
        </View>
      </View>
      <AppText variant="headlineMd" className="text-center">
        {title}
      </AppText>
      <AppText variant="bodyMd" className="mt-2 text-center text-on-surface-variant">
        {description}
      </AppText>
    </View>
  );
}
