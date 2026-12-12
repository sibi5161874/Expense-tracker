import { useRef } from "react";
import { Animated } from "react-native";

/**
 * Headless wireframe no-op press hook (preserves API without decorative spring scale).
 */
export function usePressScale(_customScale?: number) {
  const scale = useRef(new Animated.Value(1)).current;

  function onPressIn() {}

  function onPressOut() {}

  return { animatedStyle: { transform: [{ scale }] }, onPressIn, onPressOut };
}
