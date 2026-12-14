import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, Info, X, XCircle } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

export type ToastTone = "success" | "info" | "error";

export interface ToastOptions {
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, options?: ToastOptions) => void;
  dismissToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION_MS = 3000;
const enterEasing = Easing.bezier(motion.easeOut.x1, motion.easeOut.y1, motion.easeOut.x2, motion.easeOut.y2);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextIdRef = useRef(1);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const id = nextIdRef.current++;
    const tone = options?.tone ?? "success";
    const duration = options?.durationMs ?? DEFAULT_DURATION_MS;
    setToast({ id, message, tone });
    if (duration > 0) {
      timerRef.current = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        timerRef.current = null;
      }, duration);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <FloatingToast toast={toast} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {}, dismissToast: () => {} };
  }
  return ctx;
}

function FloatingToast({ toast, onDismiss }: { toast: ToastItem | null; onDismiss: () => void }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = usePrefersReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-16)).current;

  useEffect(() => {
    if (!toast) return;
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    opacity.setValue(0);
    translateY.setValue(-16);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: motion.duration.fast, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: motion.duration.base, easing: enterEasing, useNativeDriver: true }),
    ]).start();
  }, [toast, reducedMotion, opacity, translateY]);

  if (!toast) return null;

  const iconColor =
    toast.tone === "error"
      ? theme.destructive
      : toast.tone === "info"
        ? theme.info
        : theme.success;
  const borderColor =
    toast.tone === "error"
      ? `${theme.destructive}55`
      : toast.tone === "info"
        ? `${theme.info}55`
        : `${theme.success}55`;
  const Icon = toast.tone === "error" ? XCircle : toast.tone === "info" ? Info : CheckCircle2;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: 16,
        right: 16,
        zIndex: 100,
        elevation: 12,
        alignItems: "center",
      }}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          width: "100%",
          maxWidth: 480,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderRadius: 16,
          borderWidth: 1,
          borderColor,
          backgroundColor: theme.surfaceContainerLowest || theme.card,
          paddingHorizontal: 14,
          paddingVertical: 11,
          opacity,
          transform: [{ translateY }],
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: theme.mode === "dark" ? 0.4 : 0.14,
          shadowRadius: 12,
          elevation: 8,
        }}
      >
        <Icon size={18} color={iconColor} />
        <AppText variant="labelLg" className="flex-1 text-foreground" numberOfLines={2}>
          {toast.message}
        </AppText>
        <Pressable
          onPress={onDismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          className="rounded-full p-1 active:opacity-70"
        >
          <X size={16} color={theme.onSurfaceVariant} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
