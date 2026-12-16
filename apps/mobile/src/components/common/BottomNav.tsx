import type { ComponentProps } from "react";
import { Animated, View, Pressable } from "react-native";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LayoutDashboard, ReceiptText, PieChart, MoreHorizontal, Plus } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { usePressScale } from "@/theme/usePressScale";

type TabsBarProps = NonNullable<ComponentProps<typeof Tabs>["tabBar"]> extends (props: infer P) => unknown
  ? P
  : never;

export interface BottomNavProps extends TabsBarProps {
  onQuickAddPress?: () => void;
  onQuickAddLongPress?: () => void;
}

interface TabItemConfig {
  name: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const TAB_CONFIGS: Record<string, TabItemConfig> = {
  dashboard: {
    name: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  transactions: {
    name: "transactions",
    label: "Transactions",
    icon: ReceiptText,
  },
  portfolio: {
    name: "portfolio",
    label: "Portfolio",
    icon: PieChart,
  },
  more: {
    name: "more",
    label: "More",
    icon: MoreHorizontal,
  },
};

function NavTabItem({
  config,
  isFocused,
  onPress,
  onLongPress,
}: {
  config: TabItemConfig;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { theme } = useTheme();
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();
  const IconComponent = config.icon;
  const color = isFocused ? theme.primary : theme.onSurfaceVariant;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={config.label}
      className="min-h-[48px] flex-1 items-center justify-center"
    >
      <Animated.View style={[animatedStyle, { alignItems: "center", gap: 2 }]}>
        <IconComponent size={22} color={color} strokeWidth={isFocused ? 2.25 : 1.75} />
        <AppText variant="labelSm" style={{ color }}>
          {config.label}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

function CenterQuickAddButton({
  onPress,
  onLongPress,
}: {
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const { theme } = useTheme();
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.92);

  return (
    <View className="flex-1 items-center justify-center">
      <Animated.View style={animatedStyle}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onPress?.();
          }}
          onLongPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            onLongPress?.();
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          accessibilityRole="button"
          accessibilityLabel="Quick add"
          accessibilityHint="Tap to choose an entry type, or long press for your last-used type"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: theme.primary,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: theme.mode === "dark" ? 0.35 : 0.16,
            shadowRadius: 6,
            elevation: 4,
          }}
        >
          <Plus size={24} color={theme.onPrimary} strokeWidth={2.4} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** Hidden detail routes light up the tab they were opened from; anything else unlisted lives
 * under More (settings, reports, goals, ...). */
const PARENT_TAB: Record<string, string> = {
  "stock-detail": "portfolio",
  investments: "portfolio",
  "transactions-date": "transactions",
};

function activeTabName(routeName: string): string {
  if (TAB_CONFIGS[routeName]) return routeName;
  return PARENT_TAB[routeName] ?? "more";
}

/** Stitch bottom nav: 4 tabs + center "+" Quick Add FAB on a 90% opaque surface with hairline top edge. */
export function BottomNav({ state, descriptors, navigation, onQuickAddPress, onQuickAddLongPress }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const visibleRoutes = state.routes.filter((route) => {
    const { options } = descriptors[route.key];
    const href = (options as { href?: string | null })?.href;
    return href !== null && Boolean(TAB_CONFIGS[route.name]);
  });

  const renderTab = (route: (typeof state.routes)[number]) => {
    const config = TAB_CONFIGS[route.name]!;
    const isFocused = activeTabName(state.routes[state.index]?.name ?? "") === route.name;

    const onPress = () => {
      // Dev-only timing for the reported "More tab goes black briefly" symptom — pairs with
      // the render/mount timing log in more.tsx. Remove once that's diagnosed.
      if (__DEV__ && route.name === "more") console.log(`[more-tab-timing] tapped @ ${Date.now()}`);
      const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (isFocused || event.defaultPrevented) return;
      Haptics.selectionAsync().catch((error: unknown) => {
        if (__DEV__) console.warn("Haptics unavailable", error);
      });
      navigation.navigate(route.name, route.params);
    };

    const onLongPress = () => navigation.emit({ type: "tabLongPress", target: route.key });

    return (
      <NavTabItem
        key={route.key}
        config={config}
        isFocused={isFocused}
        onPress={onPress}
        onLongPress={onLongPress}
      />
    );
  };

  const leftTabs = visibleRoutes.slice(0, 2);
  const rightTabs = visibleRoutes.slice(2);

  return (
    <View
      accessibilityRole="tablist"
      style={{
        backgroundColor: `${theme.surfaceContainerLowest}E6`,
        borderTopWidth: 1,
        borderTopColor: theme.outlineVariant,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 6),
        paddingHorizontal: 8,
      }}
    >
      <View className="flex-row items-center">
        {leftTabs.map(renderTab)}
        <CenterQuickAddButton onPress={onQuickAddPress} onLongPress={onQuickAddLongPress} />
        {rightTabs.map(renderTab)}
      </View>
    </View>
  );
}
