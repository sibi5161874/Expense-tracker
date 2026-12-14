import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Read by screen readers when the sheet opens. */
  accessibilityLabel?: string;
}

const enterEasing = Easing.bezier(motion.easeOut.x1, motion.easeOut.y1, motion.easeOut.x2, motion.easeOut.y2);
const exitEasing = Easing.bezier(motion.easeIn.x1, motion.easeIn.y1, motion.easeIn.x2, motion.easeIn.y2);

/**
 * Stitch sheet: 24dp top corners, 32x4 handle, hairline lit top edge, 250ms entrance on
 * cubic-bezier(0.2, 0.9, 0.3, 1) with a 150ms backdrop fade. Uses useSafeAreaInsets and
 * KeyboardAvoidingView so footers clear system nav bars and keyboards without black gaps.
 */
export function BottomSheet({ visible, onClose, children, accessibilityLabel }: BottomSheetProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = usePrefersReducedMotion();
  const translateY = useRef(new Animated.Value(windowHeight)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    if (reducedMotion) {
      translateY.setValue(visible ? 0 : windowHeight);
      backdropOpacity.setValue(visible ? 1 : 0);
      if (!visible) setMounted(false);
      return;
    }
    const animation = visible
      ? Animated.parallel([
          Animated.timing(translateY, { toValue: 0, duration: motion.duration.sheet, easing: enterEasing, useNativeDriver: true }),
          Animated.timing(backdropOpacity, { toValue: 1, duration: motion.duration.fast, useNativeDriver: true }),
        ])
      : Animated.parallel([
          Animated.timing(translateY, { toValue: windowHeight, duration: motion.duration.base, easing: exitEasing, useNativeDriver: true }),
          Animated.timing(backdropOpacity, { toValue: 0, duration: motion.duration.fast, useNativeDriver: true }),
        ]);
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, mounted, reducedMotion, translateY, backdropOpacity, windowHeight]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
        >
          <Animated.View
            style={{
              flex: 1,
              backgroundColor: "#000000",
              opacity: backdropOpacity.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }),
            }}
          />
        </Pressable>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          pointerEvents="box-none"
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            style={{
              width: "100%",
              maxHeight: windowHeight - insets.top - 16,
              flexShrink: 1,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: theme.outlineVariant,
              backgroundColor: theme.surfaceContainerLowest,
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateY }],
            }}
          >
            <View className="items-center pb-2 pt-3" importantForAccessibility="no">
              <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: theme.outline, opacity: 0.4 }} />
            </View>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
