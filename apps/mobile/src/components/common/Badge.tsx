import { View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { cn } from "@/lib/cn";
import type { BadgeTone } from "@/lib/badgeTones";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "bg-success-subtle",
  destructive: "bg-destructive-subtle",
  warning: "bg-warning-subtle",
  info: "bg-info-subtle",
  neutral: "bg-muted",
};

const TONE_TEXT_CLASSES: Record<BadgeTone, string> = {
  success: "text-success",
  destructive: "text-destructive",
  warning: "text-warning-foreground",
  info: "text-info",
  neutral: "text-muted-foreground",
};

/** Mirrors apps/web/src/components/shared/StatusBadge.tsx. */
export function StatusBadge({ tone: _tone, children, className }: { tone: BadgeTone; children: string; className?: string }) {
  return (
    <View className={cn("self-start rounded-md border border-border bg-card px-2 py-0.5", className)}>
      <AppText className="text-xs font-medium text-foreground">{children}</AppText>
    </View>
  );
}

/** Wireframe Notification / Count Badge */
export function Badge({
  count,
  variant: _variant = "error",
  className,
}: {
  count?: number;
  variant?: "error" | "primary";
  className?: string;
}) {
  const isDot = count === undefined;

  if (isDot) {
    return <View className={cn("size-2 rounded-full bg-primary", className)} />;
  }

  return (
    <View
      className={cn(
        "min-w-[18px] h-[18px] rounded-md border border-border bg-primary px-1 items-center justify-center",
        className
      )}
    >
      <AppText className="text-[10px] font-bold text-primary-foreground">
        {count > 99 ? "99+" : count}
      </AppText>
    </View>
  );
}
