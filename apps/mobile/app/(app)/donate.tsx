import { Linking, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Heart } from "lucide-react-native";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { WEB_APP_URL } from "@/lib/webApi";
import { useTheme } from "@/theme/ThemeProvider";

const POINTS = ["No ads and no selling of your data", "Server, database and price-feed costs", "New features and Indian bank and broker formats"];

/** Donations are taken on the web page (UPI QR and Buy Me a Coffee) so payment details live in one place. */
export default function DonateScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Donate" />
      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View className="gap-5 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
          <View className="size-12 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.secondaryContainer }}>
            <Heart size={22} color={theme.onSecondaryContainer} />
          </View>
          <View className="gap-1.5">
            <AppText variant="headlineMd" accessibilityRole="header">
              Support KashMap
            </AppText>
            <AppText variant="bodyLg" className="text-on-surface-variant">
              KashMap is built and run by one developer. A donation of any size goes to:
            </AppText>
          </View>
          <View className="gap-2.5">
            {POINTS.map((p) => (
              <View key={p} className="flex-row items-start gap-3">
                <View className="mt-2 size-1.5 rounded-full" style={{ backgroundColor: theme.primary }} />
                <AppText variant="bodyLg" className="flex-1">
                  {p}
                </AppText>
              </View>
            ))}
          </View>
          <Button size="lg" className="w-full" onPress={() => Linking.openURL(`${WEB_APP_URL}/donate`)}>
            Donate by UPI or card
          </Button>
          <AppText variant="bodyMd" className="text-center text-on-surface-variant">
            Opens the donate page in your browser, with a UPI QR code and Buy Me a Coffee.
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
