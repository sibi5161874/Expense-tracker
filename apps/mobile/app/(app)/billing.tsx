import { useEffect } from "react";
import { AppState, Linking, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { useQueryClient } from "@tanstack/react-query";
import { PAID_TIER_ENABLED, PRICING } from "@repo/shared/config";
import { useEntitlements } from "@/hooks/useEntitlements";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { SkeletonCard } from "@/components/common/Skeleton";
import { heroColors } from "@/components/reports/ReportKit";
import { WEB_APP_URL } from "@/lib/webApi";
import { useTheme } from "@/theme/ThemeProvider";

const PRO_FEATURES = [
  "Bank statement import (PDF, CSV, Excel)",
  "Broker tradebook and CAS import",
  "Live price refresh for stocks and funds",
  "PDF and CSV export for every report",
  "Capital gains and tax-loss harvesting",
  "Financial calculators and historical charts",
  "No limits on assets, goals and liabilities",
];

interface PlanCopy {
  eyebrow: string;
  title: string;
  body: string;
}

function planCopy(tier: string, trialDaysRemaining: number | null): PlanCopy {
  if (!PAID_TIER_ENABLED) {
    return { eyebrow: "Free for everyone", title: "Every feature is unlocked", body: "Paid plans are switched off for now, so nothing on this account is limited." };
  }
  if (tier === "pro") return { eyebrow: "Lifetime", title: "KashMap Pro", body: "Paid once. Every feature, with no limits, for as long as KashMap runs." };
  if (tier === "trial") {
    const days = trialDaysRemaining ?? 0;
    return { eyebrow: "Trial", title: `${days} ${days === 1 ? "day" : "days"} of Pro left`, body: "Everything is unlocked until the trial ends. Your data stays either way." };
  }
  return { eyebrow: "Free plan", title: "KashMap Free", body: "Tracking, budgets, goals and reports are free. Pro adds imports, live prices and exports." };
}

export default function BillingScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { tier, isPro, isLoading, trialDaysRemaining } = useEntitlements();
  const copy = planCopy(tier, trialDaysRemaining);
  const hero = heroColors(theme);
  const showUpgrade = PAID_TIER_ENABLED && !isPro;

  // Checkout happens in the browser; refetch the profile when the user comes back so a new tier shows at once.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Plan & billing" />
      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <SkeletonCard lines={2} />
        ) : (
          <View className="gap-2 rounded-card p-5" style={{ backgroundColor: hero.bg, borderWidth: theme.mode === "dark" ? 1 : 0, borderColor: theme.outlineVariant }}>
            <View className="self-start rounded-full px-3 py-1" style={{ backgroundColor: theme.mintTint }}>
              <AppText variant="labelMd" style={{ color: "#102A12" }}>
                {copy.eyebrow}
              </AppText>
            </View>
            <AppText variant="headlineMd" style={{ color: hero.fg }} accessibilityRole="header">
              {copy.title}
            </AppText>
            <AppText variant="bodyLg" style={{ color: hero.muted }}>
              {copy.body}
            </AppText>
          </View>
        )}

        <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
          <AppText variant="titleLg">{PAID_TIER_ENABLED ? "What Pro includes" : "Included at no cost"}</AppText>
          <View className="gap-3">
            {PRO_FEATURES.map((f) => (
              <View key={f} className="flex-row items-start gap-3">
                <View className="size-5 items-center justify-center rounded-full" style={{ backgroundColor: theme.successSubtle, marginTop: 2 }}>
                  <Check size={12} color={theme.success} />
                </View>
                <AppText variant="bodyLg" className="flex-1">
                  {f}
                </AppText>
              </View>
            ))}
          </View>
          {showUpgrade ? (
            <View className="gap-3 border-t border-outline-variant" style={{ paddingTop: 16 }}>
              <View className="flex-row items-baseline gap-2">
                <AppText variant="displayMd">{`₹${PRICING.lifetime.priceRupees}`}</AppText>
                <AppText variant="bodyMd" className="text-on-surface-variant">
                  once, lifetime access
                </AppText>
              </View>
              <Button size="lg" className="w-full" onPress={() => Linking.openURL(`${WEB_APP_URL}/pricing`)}>
                Upgrade on the web
              </Button>
              <AppText variant="bodyMd" className="text-on-surface-variant">
                Payment opens in your browser. Come back to the app afterwards and your plan updates here.
              </AppText>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
