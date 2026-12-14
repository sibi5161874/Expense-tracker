import { useCallback, useState } from "react";
import { router, Tabs } from "expo-router";
import { Easing, View } from "react-native";
import { BottomNav } from "@/components/common/BottomNav";
import {
  UniversalQuickAddSheet,
  getLastQuickAddType,
  type QuickAddOptionType,
} from "@/components/shared/UniversalQuickAddSheet";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

type FormType = Exclude<QuickAddOptionType, "quick-type">;

export default function TabsLayout() {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeForm, setActiveForm] = useState<FormType | null>(null);

  const handleQuickAddPress = useCallback(() => {
    setPickerOpen(true);
  }, []);

  const handleQuickAddLongPress = useCallback(async () => {
    const lastType = await getLastQuickAddType();
    if (!lastType) {
      setPickerOpen(true);
      return;
    }
    if (lastType === "quick-type") {
      router.push("/quick-add");
      return;
    }
    setActiveForm(lastType);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Tabs
        backBehavior="history"
        tabBar={(props) => (
          <BottomNav
            {...props}
            onQuickAddPress={handleQuickAddPress}
            onQuickAddLongPress={() => void handleQuickAddLongPress()}
          />
        )}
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

      <UniversalQuickAddSheet
        visible={pickerOpen}
        activeForm={activeForm}
        onClosePicker={() => setPickerOpen(false)}
        onSelectType={(type) => {
          if (type !== "quick-type") setActiveForm(type);
        }}
        onCloseForm={() => setActiveForm(null)}
      />
    </View>
  );
}
