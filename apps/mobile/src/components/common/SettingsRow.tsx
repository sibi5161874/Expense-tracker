import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

interface SettingsRowProps {
  label: string;
  description?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** Stitch settings row: 56dp minimum, body-lg label with an optional body-md description,
 * and a trailing control, value or chevron. */
export function SettingsRow({
  label,
  description,
  icon,
  trailing,
  onPress,
  showChevron,
  destructive,
  disabled,
  accessibilityLabel,
}: SettingsRowProps) {
  const { theme } = useTheme();
  const content = (
    <>
      {icon ? <View className="size-8 items-center justify-center">{icon}</View> : null}
      <View className="flex-1 gap-0.5">
        <AppText variant="bodyLg" style={{ color: destructive ? theme.destructive : theme.foreground }}>
          {label}
        </AppText>
        {description ? (
          <AppText variant="bodyMd" className="text-on-surface-variant">
            {description}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <ChevronRight size={20} color={theme.onSurfaceVariant} /> : null}
    </>
  );

  if (!onPress) {
    return <View className="min-h-14 flex-row items-center gap-3 px-4 py-3.5">{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (description ? `${label}. ${description}` : label)}
      accessibilityState={{ disabled: !!disabled }}
      className="min-h-14 flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-container-low disabled:opacity-50"
    >
      {content}
    </Pressable>
  );
}
