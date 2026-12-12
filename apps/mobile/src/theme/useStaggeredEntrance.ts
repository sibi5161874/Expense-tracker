import { useRef } from "react";
import { Animated } from "react-native";

/**
 * Headless wireframe no-op entrance hook (renders immediately with no stagger/fade).
 */
export function useStaggeredEntrance(_index: number) {
  const opacity = useRef(new Animated.Value(1)).current;

  return {
    opacity,
    transform: [{ translateY: 0 }],
  };
}
