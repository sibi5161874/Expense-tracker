import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname, type Href } from "expo-router";
import { ChevronRight, FileSpreadsheet, FileText, Lock } from "lucide-react-native";
import { useEntitlements } from "@/hooks/useEntitlements";
import { exportReportToPdf } from "@/lib/exportToPdf";
import { exportReportToCsv, type ExcelSheet } from "@/lib/exportToCsv";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Dialog } from "@/components/common/Dialog";
import { IconButton } from "@/components/common/IconButton";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SkeletonCard, SkeletonList } from "@/components/common/Skeleton";
import { REPORT_SWITCHER } from "@/components/reports/reportRegistry";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

export type Tone = "default" | "positive" | "negative" | "muted" | "warning";

export function toneColor(tone: Tone, theme: ResolvedTheme): string {
  const colors: Record<Tone, string> = {
    default: theme.foreground,
    positive: theme.success,
    negative: theme.destructive,
    muted: theme.onSurfaceVariant,
    warning: theme.warning,
  };
  return colors[tone];
}

export function signTone(value: number): Tone {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "default";
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Compact PDF / CSV pills for the header. Pro-gated by the `reportExport` feature, like web. */
export function ReportExportActions({ title, description, sheets }: { title: string; description: string; sheets: ExcelSheet[] }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(onRefresh);
  const { hasFeature } = useEntitlements();
  const canExport = hasFeature("reportExport");
  const [busy, setBusy] = useState<"pdf" | "csv" | null>(null);
  const [message, setMessage] = useState<{ title: string; body: string; upgrade: boolean } | null>(null);

  if (!sheets.some((s) => s.rows.length > 0)) return null;

  async function run(kind: "pdf" | "csv") {
    if (!canExport) {
      setMessage({ title: "Exports are a Pro feature", body: "Upgrade to save any report as a PDF or CSV.", upgrade: true });
      return;
    }
    setBusy(kind);
    try {
      if (kind === "pdf") await exportReportToPdf(title, description, sheets, slugify(title));
      else await exportReportToCsv(slugify(title), sheets);
    } catch (err) {
      setMessage({ title: `Could not export ${kind.toUpperCase()}`, body: err instanceof Error ? err.message : String(err), upgrade: false });
    } finally {
      setBusy(null);
    }
  }

  function exportIcon(kind: "pdf" | "csv") {
    if (busy === kind) return <ActivityIndicator size="small" color={theme.foreground} />;
    if (!canExport) return <Lock size={18} color={theme.onSurfaceVariant} />;
    const Icon = kind === "pdf" ? FileText : FileSpreadsheet;
    return <Icon size={20} color={theme.foreground} />;
  }

  return (
    <View className="flex-row">
      <IconButton
        icon={exportIcon("pdf")}
        onPress={() => run("pdf")}
        disabled={busy !== null}
        accessibilityLabel={canExport ? `Export ${title} as PDF` : "Export as PDF, Pro feature"}
      />
      <IconButton
        icon={exportIcon("csv")}
        onPress={() => run("csv")}
        disabled={busy !== null}
        accessibilityLabel={canExport ? `Export ${title} as CSV` : "Export as CSV, Pro feature"}
      />
      <Dialog
        visible={message !== null}
        title={message?.title ?? ""}
        description={message?.body ?? ""}
        confirmLabel={message?.upgrade ? "View plans" : "OK"}
        cancelLabel={message?.upgrade ? "Not now" : undefined}
        onConfirm={() => {
          const upgrade = message?.upgrade;
          setMessage(null);
          if (upgrade) router.push("/billing");
        }}
        onCancel={() => setMessage(null)}
      />
    </View>
  );
}

/** Horizontal chip strip that jumps between reports; the current one is selected and scrolled into view. */
function ReportSwitcher() {
  const pathname = usePathname();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const activeHref = REPORT_SWITCHER.find((r) => r.href === pathname)?.href;

  useEffect(() => {
    if (!activeHref) return;
    const timer = setTimeout(() => {
      const x = offsets.current[activeHref];
      if (x !== undefined) scrollRef.current?.scrollTo({ x: Math.max(0, x - 16), animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [activeHref]);

  return (
    <View className="border-b border-outline-variant">
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
        {REPORT_SWITCHER.map((report) => (
          <View
            key={report.href}
            onLayout={(e) => {
              offsets.current[report.href] = e.nativeEvent.layout.x;
            }}
          >
            <Chip label={report.short} selected={report.href === activeHref} onPress={() => router.replace(report.href as Href)} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

interface ReportScaffoldProps {
  title: string;
  /** One line under the switcher: the period or scope the numbers cover. */
  scope?: string;
  exportTitle?: string;
  exportDescription?: string;
  sheets?: ExcelSheet[];
  isLoading?: boolean;
  error?: Error | null;
  onRefresh?: () => void;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: { label: string; onPress: () => void };
  /** Controls such as a period or FY picker, shown above the content. */
  controls?: ReactNode;
  children?: ReactNode;
}

/** Stitch report page: header with exports, report switcher, then loading, error, empty or content. */
export function ReportScaffold({
  title,
  scope,
  exportTitle,
  exportDescription,
  sheets = [],
  isLoading,
  error,
  onRefresh,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  controls,
  children,
}: ReportScaffoldProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(onRefresh);

  function body() {
    if (isLoading) {
      return (
        <>
          <SkeletonCard lines={3} />
          <SkeletonList rows={4} />
        </>
      );
    }
    if (error) {
      return (
        <InlineAlert
          tone="error"
          action={
            onRefresh ? (
              <Button variant="ghost" size="sm" onPress={onRefresh}>
                Retry
              </Button>
            ) : undefined
          }
        >
          {`Could not load this report: ${error.message}`}
        </InlineAlert>
      );
    }
    if (isEmpty) {
      return (
        <EmptyState
          illustration="reports"
          title={emptyTitle}
          description={emptyDescription}
          primaryAction={emptyAction ? { label: emptyAction.label, onPress: emptyAction.onPress } : undefined}
        />
      );
    }
    return children;
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title={title}
        actions={
          !isLoading && !error && !isEmpty ? (
            <ReportExportActions title={exportTitle ?? title} description={exportDescription ?? scope ?? ""} sheets={sheets} />
          ) : null
        }
      />
      <ReportSwitcher />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />
          ) : undefined
        }
      >
        {scope ? (
          <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
            {scope}
          </AppText>
        ) : null}
        {controls}
        {body()}
      </ScrollView>
    </SafeAreaView>
  );
}

export interface HeroStat {
  label: string;
  value: string;
  tone?: Tone;
}

/** Hero surface: near-black in light mode, raised surface in dark, so it stays the page's anchor in both. */
export function heroColors(theme: ResolvedTheme) {
  const dark = theme.mode === "dark";
  return {
    bg: dark ? theme.surfaceContainerHigh : "#1C1B1A",
    fg: dark ? theme.foreground : "#FAFAF9",
    muted: dark ? theme.onSurfaceVariant : "#D6D3D1",
    divider: dark ? theme.outlineVariant : "rgba(255,255,255,0.14)",
    positive: dark ? theme.success : "#86EFAC",
    negative: dark ? theme.destructive : "#FCA5A5",
  };
}

interface ReportHeroProps {
  eyebrow?: string;
  value: string;
  caption?: string;
  stats?: HeroStat[];
  footer?: ReactNode;
  accessibilityLabel?: string;
}

export function ReportHero({ eyebrow, value, caption, stats, footer, accessibilityLabel }: ReportHeroProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(onRefresh);
  const c = heroColors(theme);
  const statColor = (tone: Tone | undefined) => {
    if (tone === "positive") return c.positive;
    if (tone === "negative") return c.negative;
    return c.fg;
  };
  return (
    <View className="gap-4 rounded-card p-5" style={{ backgroundColor: c.bg, borderWidth: theme.mode === "dark" ? 1 : 0, borderColor: theme.outlineVariant }} accessibilityLabel={accessibilityLabel}>
      <View className="gap-1.5">
        {eyebrow ? (
          <View className="self-start rounded-full px-3 py-1" style={{ backgroundColor: theme.mintTint }}>
            <AppText variant="labelMd" style={{ color: "#102A12" }}>
              {eyebrow}
            </AppText>
          </View>
        ) : null}
        <AppText variant="displayMd" style={{ color: c.fg }} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        {caption ? (
          <AppText variant="bodyLg" style={{ color: c.muted }}>
            {caption}
          </AppText>
        ) : null}
      </View>
      {stats && stats.length > 0 ? (
        <View className="flex-row gap-3" style={{ borderTopWidth: 1, borderTopColor: c.divider, paddingTop: 16 }}>
          {stats.map((stat) => (
            <View key={stat.label} className="flex-1 gap-1">
              <AppText variant="labelMd" style={{ color: c.muted }} numberOfLines={1}>
                {stat.label}
              </AppText>
              <AppText variant="monoMd" style={{ color: statColor(stat.tone) }} numberOfLines={1} adjustsFontSizeToFit>
                {stat.value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {footer}
    </View>
  );
}

export function ReportSectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
      {children}
    </AppText>
  );
}

export interface ReportRowData {
  key: string;
  label: string;
  /** Secondary line under the label. */
  detail?: string;
  value?: string;
  valueTone?: Tone;
  /** Small line under the value, e.g. a percentage. */
  valueDetail?: string;
  /** 0–1; draws a thin bar under the row. */
  progress?: number;
  progressColor?: string;
  leading?: ReactNode;
  onPress?: () => void;
}

function ReportRowView({ row }: { row: ReportRowData }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(onRefresh);
  const content = (
    <View className="gap-2.5">
      <View className="flex-row items-center gap-3">
        {row.leading}
        <View className="flex-1 gap-0.5">
          <AppText variant="bodyLg" numberOfLines={1}>
            {row.label}
          </AppText>
          {row.detail ? (
            <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={2}>
              {row.detail}
            </AppText>
          ) : null}
        </View>
        {row.value !== undefined ? (
          <View className="items-end gap-0.5">
            <AppText variant="monoMd" style={{ color: toneColor(row.valueTone ?? "default", theme) }} numberOfLines={1}>
              {row.value}
            </AppText>
            {row.valueDetail ? (
              <AppText variant="monoSm" className="text-on-surface-variant">
                {row.valueDetail}
              </AppText>
            ) : null}
          </View>
        ) : null}
        {row.onPress ? <ChevronRight size={20} color={theme.onSurfaceVariant} /> : null}
      </View>
      {row.progress !== undefined ? (
        <View className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: theme.surfaceContainerHigh }}>
          <View
            className="h-full rounded-full"
            style={{ width: `${Math.round(Math.min(1, Math.max(0, row.progress)) * 100)}%`, backgroundColor: row.progressColor ?? theme.primary }}
          />
        </View>
      ) : null}
    </View>
  );

  if (row.onPress) {
    return (
      <Pressable
        onPress={row.onPress}
        accessibilityRole="button"
        accessibilityLabel={[row.label, row.value, row.detail].filter(Boolean).join(", ")}
        className="min-h-14 justify-center px-5 py-3.5 active:bg-surface-container-low"
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View className="min-h-14 justify-center px-5 py-3.5" accessible accessibilityLabel={[row.label, row.value, row.detail].filter(Boolean).join(", ")}>
      {content}
    </View>
  );
}

/** Hairline-separated rows in one 24dp card. */
export function ReportList({ rows, emptyText }: { rows: ReportRowData[]; emptyText?: string }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshing, onRefresh: handleRefresh } = usePullToRefresh(onRefresh);
  if (rows.length === 0) {
    return emptyText ? (
      <View className="rounded-card border border-outline-variant bg-surface-container-lowest p-5">
        <AppText variant="bodyMd" className="text-on-surface-variant">
          {emptyText}
        </AppText>
      </View>
    ) : null;
  }
  return (
    <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
      {rows.map((row, i) => (
        <View key={row.key} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}>
          <ReportRowView row={row} />
        </View>
      ))}
    </View>
  );
}

/** Plain bordered card for charts and custom blocks. */
export function ReportCard({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
      {title ? (
        <AppText variant="titleMd" accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}
