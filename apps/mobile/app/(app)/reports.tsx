import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronRight, FileText } from "lucide-react-native";
import { REPORT_COUNT, REPORT_SECTIONS } from "@/components/reports/reportRegistry";
import { heroColors } from "@/components/reports/ReportKit";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { getFinancialYear } from "@repo/shared/logic";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme } from "@/theme/ThemeProvider";

export default function ReportsHubScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const hero = heroColors(theme);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Reports" />
      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 24 }} showsVerticalScrollIndicator={false}>
        <View className="gap-4 rounded-card p-5" style={{ backgroundColor: hero.bg, borderWidth: theme.mode === "dark" ? 1 : 0, borderColor: theme.outlineVariant }}>
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-2">
              <View className="self-start rounded-full px-3 py-1" style={{ backgroundColor: theme.mintTint }}>
                <AppText variant="labelMd" style={{ color: "#102A12" }}>
                  {getFinancialYear(isoDaysAgo(0))}
                </AppText>
              </View>
              <AppText variant="headlineMd" style={{ color: hero.fg }} accessibilityRole="header">
                Overall report
              </AppText>
              <AppText variant="bodyLg" style={{ color: hero.muted }}>
                {`Net worth, cashflow, tax and holdings in one digest across all ${REPORT_COUNT} reports.`}
              </AppText>
            </View>
            <View className="size-12 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primary }}>
              <FileText size={22} color={theme.onPrimary} />
            </View>
          </View>
          <Button size="lg" className="w-full" onPress={() => router.push("/overall-report")}>
            Open overall report
          </Button>
        </View>

        {REPORT_SECTIONS.map((section) => (
          <View key={section.title} className="gap-2">
            <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
              {section.title}
            </AppText>
            <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
              {section.reports.map((report, idx) => (
                <Pressable
                  key={report.href}
                  onPress={() => router.push(report.href)}
                  accessibilityRole="button"
                  accessibilityLabel={`${report.title}. ${report.description}`}
                  className="min-h-14 flex-row items-center gap-3 px-5 py-3.5 active:bg-surface-container-low"
                  style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
                >
                  <View className="flex-1 gap-0.5">
                    <AppText variant="bodyLg">{report.title}</AppText>
                    <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
                      {report.description}
                    </AppText>
                  </View>
                  <ChevronRight size={20} color={theme.onSurfaceVariant} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
