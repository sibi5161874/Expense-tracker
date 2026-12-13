import { useRef } from "react";
import { Animated, Easing } from "react-native";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

/**
 * Stitch tactile press: scale to 0.97 and fade to 0.85 over 120ms ease-out, then release
 * back. Transform and opacity only, both on the native driver; skipped under Reduce Motion.
 */
export function usePressScale(customScale?: number) {
  const progress = useRef(new Animated.Value(0)).current;
  const reducedMotion = usePrefersReducedMotion();
  const targetScale = customScale ?? motion.pressScale;

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, targetScale] });
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, motion.pressOpacity] });

  function animateTo(toValue: number) {
    if (reducedMotion) return;
    Animated.timing(progress, {
      toValue,
      duration: motion.duration.press,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }

  return {
    animatedStyle: { transform: [{ scale }], opacity },
    onPressIn: () => animateTo(1),
    onPressOut: () => animateTo(0),
  };
}
