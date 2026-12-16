import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import Constants from "expo-constants";
import { PAID_TIER_ENABLED } from "@repo/shared/config";
import {
  BarChart3,
  BookOpen,
  Calculator,
  ChevronRight,
  Flag,
  Heart,
  LayoutGrid,
  MessageSquare,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useThemePreference } from "@/hooks/useThemePreference";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { ASSET_CLASS_COUNT } from "@/lib/assetRows";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

interface MenuItem {
  href: Href;
  label: string;
  description: string;
  icon: LucideIcon;
}

const GROUPS: Array<{ title: string; items: MenuItem[] }> = [
  {
    title: "Wealth & tracking",
    items: [
      { href: "/assets", label: "Assets", description: `${ASSET_CLASS_COUNT} asset classes & liabilities`, icon: Wallet },
      { href: "/goals", label: "Goals", description: "Emergency fund, trips & targets", icon: Flag },
      { href: "/cashbook", label: "Cashbook", description: "Lending & borrowing ledger", icon: BookOpen },
      { href: "/insurance", label: "Insurance", description: "Term, health & policy renewals", icon: ShieldCheck },
      { href: "/investments", label: "Investment log", description: "SIPs, orders & dividend trail", icon: ReceiptText },
    ],
  },
  {
    title: "Analytics & tools",
    items: [
      { href: "/reports", label: "Reports", description: "14 reports + overall report", icon: BarChart3 },
      { href: "/calculators", label: "Financial calculators", description: "SIP, EMI, PPF & compound interest", icon: Calculator },
    ],
  },
  {
    title: "Workspace & app",
    items: [
      { href: "/config", label: "Accounts & budgets", description: "Bank accounts, categories & limits", icon: SlidersHorizontal },
      { href: "/widget-settings", label: "Home screen widgets", description: "Add the Quick Log widget & set default accounts", icon: LayoutGrid },
      { href: "/settings", label: "Settings & data export", description: "CSV/JSON backup, privacy & account", icon: Settings },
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

function currentAppearance(theme: ResolvedTheme): AppearanceValue {
  if (theme.mode !== "dark") return "light";
  return theme.amoled ? "amoled" : "dark";
}

/** Initials from the Google display name when there is one, otherwise the email. */
function profileInitials(name: string | null, email: string | undefined): string {
  if (name) {
    const words = name.trim().split(/\s+/);
    if (words.length > 1) return `${words[0]![0]}${words[words.length - 1]![0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }
  return (email ?? "KM").slice(0, 2).toUpperCase();
}

function displayName(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.full_name ?? metadata?.name;
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function profileSubtitle(isAnonymous: boolean, name: string | null, email: string | undefined): string {
  if (isAnonymous) return "Add an email in Settings to keep this data";
  if (name && email) return email;
  return "Signed in";
}

interface TierPill {
  label: string;
  bg: string;
  fg: string;
}

function tierPill(tier: string, trialDaysRemaining: number | null, theme: ResolvedTheme): TierPill {
  if (!PAID_TIER_ENABLED) return { label: "All features", bg: theme.mintTint, fg: "#102A12" };
  if (tier === "trial") {
    const days = trialDaysRemaining ?? 0;
    return { label: `Trial · ${days} ${days === 1 ? "day" : "days"} left`, bg: theme.secondaryContainer, fg: theme.onSecondaryContainer };
  }
  if (tier === "free") return { label: "Free", bg: theme.surfaceContainer, fg: theme.onSurfaceVariant };
  return { label: "Pro", bg: theme.mintTint, fg: "#102A12" };
}

export default function MoreScreen() {
  const { user, isAnonymous } = useAuth();
  const { theme, setAmoled } = useTheme();
  const { setPreference } = useThemePreference();
  const { tier, trialDaysRemaining } = useEntitlements();
  const name = displayName(user?.user_metadata);
  const pill = tierPill(tier, trialDaysRemaining, theme);
  const version = Constants.expoConfig?.version;

  // Temporary dev-only timing to track down the reported "More tab goes black for a few
  // seconds" symptom — no confirmed cause yet (see the production-readiness plan's Bug 6).
  // Remove once that's diagnosed. __renderedAt is set on every render (cheap); the effect
  // only fires once this screen has actually committed and painted, so the gap between the
  // two timestamps (plus how long after the tap this first render log appears) is the number
  // that matters, not either one alone.
  if (__DEV__) console.log(`[more-tab-timing] render @ ${Date.now()}`);
  useEffect(() => {
    if (__DEV__) console.log(`[more-tab-timing] mounted/committed @ ${Date.now()}`);
  }, []);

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
      <AppHeader
        title="More"
        showBack={false}
        actions={version ? <AppText variant="monoSm" className="px-2 text-on-surface-variant">{`v${version}`}</AppText> : null}
      />

      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40, gap: 24 }} showsVerticalScrollIndicator={false}>
        <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
          <Pressable
            onPress={() => router.push(isAnonymous ? "/settings" : "/billing")}
            accessibilityRole="button"
            accessibilityLabel={isAnonymous ? "Guest account. Open settings to save your data" : `${name ?? user?.email ?? "Account"}, ${pill.label} plan. Open billing`}
            className="flex-row items-center gap-4 active:opacity-80"
          >
            <View className="size-12 items-center justify-center rounded-full" style={{ backgroundColor: theme.primaryContainer }}>
              <AppText variant="titleMd" style={{ color: theme.onPrimaryContainer }}>
                {isAnonymous ? "G" : profileInitials(name, user?.email)}
              </AppText>
            </View>
            <View className="flex-1 gap-0.5">
              <AppText variant="titleLg" numberOfLines={1}>
                {isAnonymous ? "Guest account" : name ?? user?.email ?? "Your account"}
              </AppText>
              <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                {profileSubtitle(isAnonymous, name, user?.email)}
              </AppText>
            </View>
            <View className="rounded-full px-3 py-1" style={{ backgroundColor: pill.bg }}>
              <AppText variant="labelMd" style={{ color: pill.fg }}>
                {pill.label}
              </AppText>
            </View>
          </Pressable>

          <View className="flex-row items-center justify-between gap-3 border-t border-outline-variant" style={{ paddingTop: 16 }}>
            <AppText variant="labelLg" className="text-on-surface-variant">Appearance</AppText>
            <View style={{ width: 248 }}>
              <SegmentedControl size="sm" options={APPEARANCE_OPTIONS} value={currentAppearance(theme)} onChange={handleAppearanceChange} />
            </View>
          </View>
        </View>

        {GROUPS.map((group) => (
          <View key={group.title} className="gap-2">
            <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
              {group.title}
            </AppText>
            <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
              {group.items.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => router.push(item.href)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.label}. ${item.description}`}
                    className="min-h-[72px] flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-container-low"
                    style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
                  >
                    <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.surfaceContainer }}>
                      <Icon size={20} color={theme.foreground} />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <AppText variant="titleMd">{item.label}</AppText>
                      <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                        {item.description}
                      </AppText>
                    </View>
                    <ChevronRight size={20} color={theme.onSurfaceVariant} />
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
