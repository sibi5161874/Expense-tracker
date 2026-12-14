import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsMutating } from "@tanstack/react-query";
import { CheckCircle2, RefreshCw, WifiOff, X } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

type SyncState = "offline" | "syncing" | "synced";

function pluralizeChange(count: number): string {
  return count === 1 ? "change" : "changes";
}

const enterEasing = Easing.bezier(motion.easeOut.x1, motion.easeOut.y1, motion.easeOut.x2, motion.easeOut.y2);

/**
 * Floating network/sync status overlay. Positioned absolutely above content using
 * insets.top + 8 so appearing or dismissing never shifts screen layout.
 */
export function OfflineBanner() {
  const isOnline = useNetworkStatus();
  const pendingMutations = useIsMutating();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();

  const [showSynced, setShowSynced] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const wasPendingRef = useRef(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-16)).current;

  useEffect(() => {
    const isPending = !isOnline || pendingMutations > 0;
    if (isPending) {
      wasPendingRef.current = true;
      setShowSynced(false);
      setDismissed(false);
      return;
    }
    if (wasPendingRef.current) {
      wasPendingRef.current = false;
      setShowSynced(true);
      setDismissed(false);
      const timer = setTimeout(() => setShowSynced(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, pendingMutations]);

  const isVisible = (!isOnline || pendingMutations > 0 || showSynced) && !dismissed;
  const state: SyncState = !isOnline ? "offline" : pendingMutations > 0 ? "syncing" : "synced";

  useEffect(() => {
    if (!isVisible) return;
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
  }, [isVisible, state, reducedMotion, opacity, translateY]);

  if (!isVisible) return null;

  let icon: ReactNode;
  let label: string;
  let accessibilityLabel: string;
  let borderColor: string;

  switch (state) {
    case "offline": {
      icon = <WifiOff size={15} color={theme.warning || "#f59e0b"} />;
      label =
        pendingMutations > 0
          ? `Offline • ${pendingMutations} ${pluralizeChange(pendingMutations)} queued`
          : "Offline • Changes will sync automatically";
      accessibilityLabel = "Offline notice";
      borderColor = theme.outlineVariant ? `${theme.outlineVariant}88` : theme.border;
      break;
    }
    case "syncing": {
      icon = <RefreshCw size={15} color={theme.primary} />;
      label = `Syncing ${pendingMutations} ${pluralizeChange(pendingMutations)}…`;
      accessibilityLabel = "Syncing notice";
      borderColor = theme.outlineVariant ? `${theme.outlineVariant}88` : theme.border;
      break;
    }
    case "synced": {
      icon = <CheckCircle2 size={15} color={theme.success || "#22c55e"} />;
      label = "Connected • Synced";
      accessibilityLabel = "Online notice";
      borderColor = theme.success ? `${theme.success}66` : theme.border;
      break;
    }
  }

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: 16,
        right: 16,
        zIndex: 90,
        elevation: 10,
        alignItems: "center",
      }}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLabel={accessibilityLabel}
        style={{
          width: "100%",
          maxWidth: 480,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          borderRadius: 16,
          borderWidth: 1,
          borderColor,
          backgroundColor: theme.surfaceContainerHigh || theme.card,
          paddingHorizontal: 14,
          paddingVertical: 10,
          opacity,
          transform: [{ translateY }],
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: theme.mode === "dark" ? 0.35 : 0.12,
          shadowRadius: 10,
          elevation: 6,
        }}
      >
        {icon}
        <AppText className="flex-1 text-xs font-medium text-foreground">{label}</AppText>
        <Pressable
          onPress={() => setDismissed(true)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notice"
          className="rounded-full p-0.5 active:opacity-70"
        >
          <X size={14} color={theme.onSurfaceVariant} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
