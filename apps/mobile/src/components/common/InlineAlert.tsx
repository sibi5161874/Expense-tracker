import type { ReactNode } from "react";
import { View } from "react-native";
import { AlertTriangle, CheckCircle2, Info, WifiOff, XCircle, type LucideIcon } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type AlertTone = "error" | "warning" | "success" | "info" | "offline";

const ICONS: Record<AlertTone, LucideIcon> = {
  error: XCircle,
  warning: AlertTriangle,
  success: CheckCircle2,
  info: Info,
  offline: WifiOff,
};

function toneColors(tone: AlertTone, theme: ResolvedTheme): { background: string; foreground: string } {
  switch (tone) {
    case "error":
      return { background: theme.destructiveSubtle, foreground: theme.destructive };
    case "success":
      return { background: theme.successSubtle, foreground: theme.success };
    case "info":
      return { background: theme.infoSubtle, foreground: theme.info };
    case "warning":
    case "offline":
      return { background: theme.warningSubtle, foreground: theme.warning };
  }
}

/** Inline status banner: tinted container, 18dp icon, one sentence, optional action. Errors
 * are announced to screen readers as they appear. */
export function InlineAlert({ tone, children, action }: { tone: AlertTone; children: string; action?: ReactNode }) {
  const { theme } = useTheme();
  const { background, foreground } = toneColors(tone, theme);
  const Icon = ICONS[tone];
  return (
    <View
      className="flex-row items-start gap-2.5 rounded-nested px-3.5 py-3"
      style={{ backgroundColor: background }}
      accessibilityRole={tone === "error" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={foreground} style={{ marginTop: 1 }} />
      <View className="flex-1 gap-2">
        <AppText variant="bodyMd" style={{ color: foreground }}>
          {children}
        </AppText>
        {action}
      </View>
    </View>
  );
}
