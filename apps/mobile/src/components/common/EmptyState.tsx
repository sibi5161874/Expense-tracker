import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { EmptyIllustration, type EmptyIllustrationKind } from "@/components/common/EmptyIllustration";
import { EMPTY_COPY } from "@/components/common/emptyCopy";
import { cn } from "@/lib/cn";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

interface EmptyAction {
  label?: string;
  onPress: () => void;
}

interface EmptyStateProps {
  /** Stitch illustration; also supplies default title, description and button labels. */
  illustration?: EmptyIllustrationKind;
  /** Fallback for places without a matching illustration: a 40dp icon badge. */
  icon?: LucideIcon;
  title?: string;
  description?: string;
  primaryAction?: EmptyAction;
  secondaryAction?: EmptyAction;
  /** Custom action slot, rendered under the text when no primary action is given. */
  action?: ReactNode;
  /** "card" wraps the state in a hairline card; "plain" sits directly on the canvas. */
  variant?: "card" | "plain";
  /** Compact states (inside a list section) drop the 140dp backdrop to 96dp. */
  compact?: boolean;
}

const enterEasing = Easing.bezier(motion.easeOut.x1, motion.easeOut.y1, motion.easeOut.x2, motion.easeOut.y2);

/**
 * Stitch empty state: pastel emerald circle with a line-art illustration, title-lg heading,
 * one body line, one primary action and at most one secondary. Enters with a 200ms fade and
 * 8dp rise; static under Reduce Motion.
 */
export function EmptyState({
  illustration,
  icon: Icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  action,
  variant = "card",
  compact = false,
}: EmptyStateProps) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const enter = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const copy = illustration ? EMPTY_COPY[illustration] : undefined;

  useEffect(() => {
    if (reducedMotion) {
      enter.setValue(1);
      return;
    }
    Animated.timing(enter, { toValue: 1, duration: motion.duration.base, easing: enterEasing, useNativeDriver: true }).start();
  }, [enter, reducedMotion]);

  const backdrop = compact ? 96 : 140;
  const primaryLabel = primaryAction?.label ?? copy?.primaryLabel;
  const secondaryLabel = secondaryAction?.label ?? copy?.secondaryLabel;

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
      }}
    >
      <View
        className={cn(
          "items-center px-6",
          compact ? "py-8" : "py-10",
          variant === "card" && "rounded-card border border-outline-variant bg-surface-container-lowest"
        )}
      >
      <View
        importantForAccessibility="no-hide-descendants"
        className="mb-5 items-center justify-center rounded-full"
        style={{
          width: backdrop,
          height: backdrop,
          backgroundColor: `${theme.primary}${theme.mode === "dark" ? "1F" : "14"}`,
        }}
      >
        {illustration && <EmptyIllustration kind={illustration} size={compact ? 76 : 108} />}
        {!illustration && Icon && (
          <View className="h-10 w-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primaryContainer }}>
            <Icon size={20} color={theme.onPrimaryContainer} />
          </View>
        )}
      </View>

      <AppText variant="titleLg" className="text-center">
        {title ?? copy?.title}
      </AppText>
      {(description ?? copy?.description) && (
        <AppText variant="bodyMd" className="mt-2 max-w-[280px] text-center text-on-surface-variant">
          {description ?? copy?.description}
        </AppText>
      )}

      {primaryAction && primaryLabel && (
        <View className="mt-6 w-full max-w-[240px] gap-2.5">
          <Button onPress={primaryAction.onPress} className="w-full">
            {primaryLabel}
          </Button>
          {secondaryAction && secondaryLabel && (
            <Button variant="outline" onPress={secondaryAction.onPress} className="w-full">
              {secondaryLabel}
            </Button>
          )}
        </View>
      )}
      {!primaryAction && action && <View className="mt-6">{action}</View>}
      </View>
    </Animated.View>
  );
}
