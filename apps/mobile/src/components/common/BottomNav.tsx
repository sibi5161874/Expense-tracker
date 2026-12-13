import type { ComponentProps } from "react";
import { Animated, View, Pressable } from "react-native";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LayoutDashboard, ReceiptText, PieChart, MoreHorizontal } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { usePressScale } from "@/theme/usePressScale";

export type BottomNavProps = NonNullable<ComponentProps<typeof Tabs>["tabBar"]> extends (props: infer P) => unknown
  ? P
  : never;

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

/** Stitch bottom nav: 4 tabs on a 90% opaque surface with a hairline top edge. Glass blur
 * is approximated with translucency because expo-blur was dropped to keep the APK small. */
export function BottomNav({ state, descriptors, navigation }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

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
        {state.routes.map((route) => {
          const { options } = descriptors[route.key];
          const href = (options as { href?: string | null })?.href;
          const config = TAB_CONFIGS[route.name];
          if (href === null || !config) return null;

          const isFocused = activeTabName(state.routes[state.index]?.name ?? "") === route.name;

          const onPress = () => {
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
        })}
      </View>
    </View>
  );
}
