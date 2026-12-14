import { Tabs } from "expo-router";
import { Easing, View } from "react-native";
import { BottomNav } from "@/components/common/BottomNav";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

export default function TabsLayout() {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Tabs
        backBehavior="history"
        tabBar={(props) => <BottomNav {...props} />}
        screenOptions={{
          headerShown: false,
          animation: reducedMotion ? "none" : "fade",
          sceneStyle: { backgroundColor: theme.background },
          transitionSpec: {
            animation: "timing",
            config: {
              duration: 150,
              easing: Easing.out(Easing.ease),
            },
          },
        }}
      >
        <Tabs.Screen name="dashboard" options={{ title: "Dashboard" }} />
        <Tabs.Screen name="transactions" options={{ title: "Transactions" }} />
        <Tabs.Screen name="portfolio" options={{ title: "Portfolio" }} />
        <Tabs.Screen name="more" options={{ title: "More" }} />
      </Tabs>
    </View>
  );
}
