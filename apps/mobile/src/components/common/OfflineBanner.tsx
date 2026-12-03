import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsMutating } from "@tanstack/react-query";
import { CheckCircle2, RefreshCw, WifiOff } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useTheme } from "@/theme/ThemeProvider";

type SyncState = "offline" | "syncing" | "synced";

function pluralizeChange(count: number): string {
  return count === 1 ? "change" : "changes";
}

export function OfflineBanner() {
  const isOnline = useNetworkStatus();
  const pendingMutations = useIsMutating();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const [showSynced, setShowSynced] = useState(false);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    const isPending = !isOnline || pendingMutations > 0;
    if (isPending) {
      wasPendingRef.current = true;
      setShowSynced(false);
      return;
    }
    if (wasPendingRef.current) {
      wasPendingRef.current = false;
      setShowSynced(true);
      const timer = setTimeout(() => setShowSynced(false), 2500);
      return () => clearTimeout(timer);
    }
  }, [isOnline, pendingMutations]);

  const isVisible = !isOnline || pendingMutations > 0 || showSynced;
  if (!isVisible) return null;

  const state: SyncState = !isOnline ? "offline" : pendingMutations > 0 ? "syncing" : "synced";

  let icon: ReactNode;
  let label: string;
  let accessibilityLabel: string;
  let borderColor: string;

  switch (state) {
    case "offline": {
      icon = <WifiOff size={14} color={theme.warning || "#f59e0b"} />;
      label =
        pendingMutations > 0
          ? `Offline • ${pendingMutations} ${pluralizeChange(pendingMutations)} queued`
          : "Offline • Changes will sync automatically";
      accessibilityLabel = "Offline notice";
      borderColor = theme.outlineVariant ? `${theme.outlineVariant}66` : theme.border;
      break;
    }
    case "syncing": {
      icon = <RefreshCw size={14} color={theme.primary} />;
      label = `Syncing ${pendingMutations} ${pluralizeChange(pendingMutations)}…`;
      accessibilityLabel = "Syncing notice";
      borderColor = theme.outlineVariant ? `${theme.outlineVariant}66` : theme.border;
      break;
    }
    case "synced": {
      icon = <CheckCircle2 size={14} color={theme.success || "#22c55e"} />;
      label = "Connected • Synced";
      accessibilityLabel = "Online notice";
      borderColor = theme.success ? `${theme.success}55` : theme.border;
      break;
    }
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={accessibilityLabel}
      style={{
        paddingTop: Math.max(insets.top, 8),
        backgroundColor: theme.surfaceContainerHigh || theme.card,
        borderBottomWidth: 1,
        borderBottomColor: borderColor,
      }}
      className="z-50 w-full px-4 pb-2 pt-1 shadow-xs"
    >
      <View className="flex-row items-center justify-center gap-2">
        {icon}
        <AppText className="text-xs font-medium text-foreground">{label}</AppText>
      </View>
    </View>
  );
}
