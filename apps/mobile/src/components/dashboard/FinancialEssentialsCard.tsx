import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { useFinancialEssentials } from "@/hooks/useFinancialEssentials";
import { AppText } from "@/components/common/AppText";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { DashboardCard } from "@/components/dashboard/DashboardCard";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

function scoreColors(score: number, theme: ResolvedTheme): { fg: string; bg: string } {
  if (score >= 8) return { fg: theme.onPrimaryContainer, bg: theme.primaryContainer };
  if (score >= 5) return { fg: theme.warning, bg: theme.warningSubtle };
  return { fg: theme.destructive, bg: theme.destructiveSubtle };
}

/** Emergency fund, insurance and similar cover checks against recommended amounts. */
export function FinancialEssentialsCard() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { items, isLoading, hasProfileData, score } = useFinancialEssentials();

  // A brand-new account has nothing to measure against, so a perfect score would mislead.
  const hasBasis = items.some((item) => item.recommended > 0 || item.current > 0);
  if (isLoading || !hasBasis) return null;
  const badge = score === null ? null : scoreColors(score, theme);

  return (
    <DashboardCard
      title="Financial essentials"
      subtitle="Estimated from your income and expenses"
      trailing={
        badge ? (
          <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: badge.bg }}>
            <AppText variant="monoSm" style={{ color: badge.fg }}>{`${score}/10`}</AppText>
          </View>
        ) : null
      }
    >
      <View className="gap-3">
        {items.map((item) => (
          <View key={item.key} className="flex-row items-center justify-between gap-3">
            <View className="flex-1 flex-row items-center gap-2.5">
              {item.adequate ? (
                <CheckCircle2 size={16} color={theme.primary} />
              ) : (
                <XCircle size={16} color={theme.destructive} />
              )}
              <AppText variant="labelLg" className="flex-1" numberOfLines={1}>
                {item.label}
              </AppText>
            </View>
            <AppText variant="monoSm" className={item.adequate ? "text-on-surface-variant" : "text-destructive"}>
              {money(item.current, true)} / {money(item.recommended, true)}
            </AppText>
          </View>
        ))}
      </View>
      {!hasProfileData ? (
        <Pressable
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
          className="min-h-[44px] justify-center self-start active:opacity-70"
        >
          <AppText variant="labelMd" className="text-primary">Add income and dependants for a sharper check</AppText>
        </Pressable>
      ) : null}
    </DashboardCard>
  );
}
