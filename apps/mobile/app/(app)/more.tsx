import { ScrollView, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import {
  Wallet,
  Flag,
  BookOpen,
  ShieldCheck,
  ReceiptText,
  BarChart3,
  Calculator,
  SlidersHorizontal,
  Settings,
  Heart,
  MessageSquare,
  ChevronRight,
  type LucideIcon,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { AppText } from "@/components/common/AppText";
import { AppHeader } from "@/components/common/AppHeader";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { useThemePreference } from "@/hooks/useThemePreference";
import { useTheme } from "@/theme/ThemeProvider";

interface MenuItem {
  href: Href;
  label: string;
  description: string;
  icon: LucideIcon;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

const GROUPS: MenuGroup[] = [
  {
    title: "Wealth & tracking",
    items: [
      { href: "/assets", label: "Assets", description: "13 asset classes & liabilities", icon: Wallet },
      { href: "/goals", label: "Goals", description: "Emergency fund, trips & targets", icon: Flag },
      { href: "/cashbook", label: "Cashbook", description: "Lending & borrowing ledger", icon: BookOpen },
      { href: "/insurance", label: "Insurance", description: "Term, health & policy renewals", icon: ShieldCheck },
      { href: "/investments", label: "Investment log", description: "Buys, sells & imports", icon: ReceiptText },
    ],
  },
  {
    title: "Analytics & tools",
    items: [
      { href: "/reports", label: "Reports", description: "14 reports + Overall Report", icon: BarChart3 },
      { href: "/calculators", label: "Financial calculators", description: "SIP, EMI, PPF & compound interest", icon: Calculator },
    ],
  },
  {
    title: "Workspace & app",
    items: [
      { href: "/config", label: "Accounts & budgets config", description: "Bank accounts, categories & limits", icon: SlidersHorizontal },
      { href: "/settings", label: "Settings & data export", description: "Appearance, CSV export & privacy", icon: Settings },
      { href: "/donate", label: "Donate", description: "Support KashMap development", icon: Heart },
      { href: "/feedback", label: "Feedback", description: "Report a bug or suggest a feature", icon: MessageSquare },
    ],
  },
];

const APPEARANCE_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "amoled", label: "AMOLED" },
];

type AppearanceValue = "light" | "dark" | "amoled";

function initialsFrom(email: string | undefined): string {
  return (email ?? "KM").slice(0, 2).toUpperCase();
}

export default function MoreScreen() {
  const { user } = useAuth();
  const { theme, setAmoled } = useTheme();
  const { preference, setPreference } = useThemePreference();

  const appearance: AppearanceValue =
    preference === "light" ? "light" : theme.mode === "dark" && theme.amoled ? "amoled" : "dark";

  async function handleAppearanceChange(value: string) {
    if (value === "light") {
      await setPreference("light");
      await setAmoled(false);
      return;
    }
    await setPreference("dark");
    await setAmoled(value === "amoled");
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack={false} />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText className="text-2xl font-semibold tracking-tight text-foreground">More</AppText>

        <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
          <View className="flex-row items-center gap-4">
            <View
              className="size-12 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.primaryContainer }}
            >
              <AppText style={{ fontSize: 16, fontWeight: "600", color: theme.onPrimaryContainer }}>
                {initialsFrom(user?.email)}
              </AppText>
            </View>
            <View className="flex-1">
              <AppText className="text-base font-semibold text-foreground" numberOfLines={1}>
                {user?.email ?? "Guest account"}
              </AppText>
              <AppText className="text-xs text-muted-foreground">
                {user?.email ? "Signed in" : "Sign in to sync across devices"}
              </AppText>
            </View>
          </View>

          <View className="h-px" style={{ backgroundColor: theme.border }} />

          <View className="gap-2">
            <AppText className="text-sm font-medium text-muted-foreground">Appearance</AppText>
            <SegmentedControl
              options={APPEARANCE_OPTIONS}
              value={appearance}
              onChange={handleAppearanceChange}
            />
          </View>
        </View>

        {GROUPS.map((group) => (
          <View key={group.title} className="gap-2">
            <AppText className="px-1 text-sm font-medium text-muted-foreground">{group.title}</AppText>
            <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
              {group.items.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => router.push(item.href)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.label}. ${item.description}`}
                    className="min-h-[68px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-container-low"
                    style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.border }}
                  >
                    <View
                      className="size-10 items-center justify-center rounded-xl"
                      style={{ backgroundColor: theme.surfaceContainer }}
                    >
                      <Icon size={18} color={theme.foreground} />
                    </View>
                    <View className="flex-1">
                      <AppText className="text-base font-semibold text-foreground">{item.label}</AppText>
                      <AppText className="text-xs text-muted-foreground" numberOfLines={1}>
                        {item.description}
                      </AppText>
                    </View>
                    <ChevronRight size={18} color={theme.mutedForeground} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
