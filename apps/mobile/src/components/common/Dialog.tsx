import { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

interface DialogProps {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

const DIALOG_EASING = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Stitch / Material 3 Dialog Component.
 * Respects top/bottom safe-area insets and keyboard height cleanly.
 */
export function Dialog({
  visible,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive,
  onConfirm,
  onCancel,
  children,
}: DialogProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = usePrefersReducedMotion();
  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1);
      opacity.setValue(visible ? 1 : 0);
      return;
    }
    Animated.parallel([
      Animated.timing(scale, {
        toValue: visible ? 1 : 0.92,
        duration: visible ? 150 : 120,
        easing: DIALOG_EASING,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: visible ? 1 : 0,
        duration: visible ? 150 : 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, reducedMotion, scale, opacity]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel}>
          <Animated.View
            style={{
              flex: 1,
              backgroundColor: "#000000",
              opacity: opacity.interpolate({ inputRange: [0, 1], outputRange: [0, 0.65] }),
            }}
          />
        </Pressable>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          pointerEvents="box-none"
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
            paddingHorizontal: 24,
          }}
        >
          <Animated.View
            style={{
              width: "100%",
              maxWidth: 420,
              maxHeight: windowHeight - insets.top - insets.bottom - 32,
              borderRadius: 28,
              padding: 24,
              gap: 16,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: theme.border,
              opacity,
              transform: [{ scale }],
              shadowColor: "#000000",
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.5,
              shadowRadius: 16,
              elevation: 10,
            }}
          >
            <View style={{ gap: 6 }}>
              <AppText style={{ fontSize: 20, fontWeight: "700", letterSpacing: -0.2 }}>{title}</AppText>
              {description && <AppText className="text-sm leading-5 text-muted-foreground">{description}</AppText>}
            </View>
            {children ? (
              <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
                {children}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <Button variant="outline" size="default" className="flex-1" onPress={onCancel}>
                {cancelLabel}
              </Button>
              <Button variant={destructive ? "destructive" : "primary"} size="default" className="flex-1" onPress={onConfirm}>
                {confirmLabel}
              </Button>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
