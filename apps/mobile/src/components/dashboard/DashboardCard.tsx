import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/common/AppText";

interface DashboardCardProps {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** Makes the header a button (e.g. jump to the full screen). */
  onPressTitle?: () => void;
  children: ReactNode;
}

/** Stitch dashboard article: 24dp hairline card, title-md heading, optional right slot. */
export function DashboardCard({ title, subtitle, trailing, onPressTitle, children }: DashboardCardProps) {
  const heading = (
    <View className="flex-1 gap-0.5">
      <AppText variant="titleMd" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="labelMd" className="text-on-surface-variant">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );

  return (
    <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
      <View className="flex-row items-center justify-between gap-3">
        {onPressTitle ? (
          <Pressable onPress={onPressTitle} accessibilityRole="button" className="flex-1 active:opacity-70">
            {heading}
          </Pressable>
        ) : (
          heading
        )}
        {trailing}
      </View>
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onPressAction,
}: {
  title: string;
  actionLabel?: string;
  onPressAction?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between px-1">
      <AppText variant="titleMd" accessibilityRole="header">
        {title}
      </AppText>
      {actionLabel && onPressAction ? (
        <Pressable
          onPress={onPressAction}
          accessibilityRole="button"
          className="min-h-[44px] justify-center px-1 active:opacity-70"
        >
          <AppText variant="labelMd" className="text-primary">
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
