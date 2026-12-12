import { ScrollView, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronRight, FileText } from "lucide-react-native";
import { REPORT_SECTIONS, type ReportLink } from "@/components/reports/reportRegistry";
import { AppText } from "@/components/common/AppText";
import { AppHeader } from "@/components/common/AppHeader";
import { Button } from "@/components/common/Button";
import { useTheme } from "@/theme/ThemeProvider";

export default function ReportsHubScreen() {
  const { theme } = useTheme();
  const reportCount = REPORT_SECTIONS.reduce((sum, section) => sum + section.reports.length, 0);

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: theme.background }}
      edges={["top"]}
    >
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 96,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Reports</AppText>
          <AppText className="text-sm text-muted-foreground">{reportCount} reports</AppText>
        </View>

        <View className="gap-4 rounded-2xl border p-5" style={{ backgroundColor: theme.foreground, borderColor: theme.foreground }}>
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1.5">
              <AppText style={{ fontSize: 20, fontWeight: "600", color: theme.background }}>Overall report</AppText>
              <AppText style={{ fontSize: 14, lineHeight: 20, color: theme.background, opacity: 0.75 }}>
                Net worth, cashflow, tax and holdings in one digest across all {reportCount} reports.
              </AppText>
            </View>
            <View className="size-11 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primary }}>
              <FileText size={20} color={theme.onPrimary} />
            </View>
          </View>
          <Button variant="primary" className="rounded-full" onPress={() => router.push("/overall-report")}>
            Open overall report
          </Button>
        </View>

        {REPORT_SECTIONS.map((section) => (
          <View key={section.title} className="gap-2">
            <AppText className="px-1 text-sm font-medium text-muted-foreground">{section.title}</AppText>
            <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
              {section.reports.map((report: ReportLink, idx: number) => (
                <Pressable
                  key={report.href}
                  onPress={() => router.push(report.href)}
                  accessibilityRole="button"
                  className="min-h-[53px] flex-row items-center justify-between px-4 active:bg-surface-container-low"
                  style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.border }}
                >
                  <AppText className="text-base text-foreground">{report.title}</AppText>
                  <ChevronRight size={18} color={theme.mutedForeground} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
