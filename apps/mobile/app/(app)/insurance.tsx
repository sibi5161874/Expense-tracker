import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Car, HeartPulse, Plus, Shield, ShieldCheck, type LucideIcon } from "lucide-react-native";
import type { InsurancePolicyInput } from "@repo/shared/schemas";
import type { InsurancePolicy } from "@repo/shared/types";
import { useInsurancePolicies } from "@/hooks/useInsurancePolicies";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SkeletonCard, SkeletonList } from "@/components/common/Skeleton";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { InsuranceSheet } from "@/components/insurance/InsuranceSheet";
import { heroColors } from "@/components/reports/ReportKit";
import { daysBetween, DUE_SOON_DAYS } from "@/lib/maturityTimeline";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type PolicyType = InsurancePolicyInput["policy_type"];

const TYPE_ICON: Record<PolicyType, LucideIcon> = { Term: ShieldCheck, Health: HeartPulse, Motor: Car, Other: Shield };

type SheetState = { open: false } | { open: true; policy?: InsurancePolicy };

function dueText(days: number): string {
  if (days < 0) return `${Math.abs(days)} days overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

function dueColor(days: number, theme: ResolvedTheme): string {
  if (days < 0) return theme.destructive;
  if (days <= DUE_SOON_DAYS) return theme.warning;
  return theme.onSurfaceVariant;
}

function toInput(p: InsurancePolicy): InsurancePolicyInput {
  return {
    policy_type: p.policy_type as PolicyType,
    insurer: p.insurer,
    policy_number: p.policy_number,
    coverage_amount: p.coverage_amount,
    premium_amount: p.premium_amount,
    premium_due_date: p.premium_due_date,
    nominee: p.nominee ?? undefined,
  };
}

function PolicyRow({ policy, today, onPress }: { policy: InsurancePolicy; today: string; onPress: () => void }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const Icon = TYPE_ICON[policy.policy_type as PolicyType] ?? Shield;
  const days = daysBetween(today, policy.premium_due_date);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${policy.insurer} ${policy.policy_type}, cover ${money(policy.coverage_amount)}, premium ${money(policy.premium_amount)}, ${dueText(days)}. Edit`}
      className="min-h-[72px] flex-row items-center gap-3 px-5 py-4 active:bg-surface-container-low"
    >
      <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.surfaceContainer }}>
        <Icon size={20} color={theme.foreground} />
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="titleMd" numberOfLines={1}>
          {policy.insurer}
        </AppText>
        <AppText variant="bodyMd" className="text-on-surface-variant" numberOfLines={1}>
          {`${policy.policy_type} · ${money(policy.coverage_amount, true)} cover`}
        </AppText>
      </View>
      <View className="items-end gap-0.5">
        <AppText variant="monoMd">{money(policy.premium_amount)}</AppText>
        <AppText variant="labelMd" style={{ color: dueColor(days, theme) }}>
          {dueText(days)}
        </AppText>
      </View>
    </Pressable>
  );
}

export default function InsuranceScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const money = useMoneyFormatter();
  const today = isoDaysAgo(0);
  const { data, isLoading, error, refetch, createInsurancePolicy, updateInsurancePolicy, deleteInsurancePolicy } = useInsurancePolicies();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  const [sheet, setSheet] = useState<SheetState>({ open: false });
  const [pendingDelete, setPendingDelete] = useState<InsurancePolicy | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const policies = useMemo(() => [...(data ?? [])].sort((a, b) => a.premium_due_date.localeCompare(b.premium_due_date)), [data]);
  const coverOf = (type: PolicyType) => policies.filter((p) => p.policy_type === type).reduce((s, p) => s + p.coverage_amount, 0);
  const premiums = policies.reduce((s, p) => s + p.premium_amount, 0);
  const dueSoon = policies.filter((p) => daysBetween(today, p.premium_due_date) <= DUE_SOON_DAYS);
  const hero = heroColors(theme);

  function confirmDelete() {
    if (!pendingDelete) return;
    const policy = pendingDelete;
    setPendingDelete(null);
    setSheet({ open: false });
    deleteInsurancePolicy(policy.id, {
      onError: (err: unknown) => setNotice(`Could not delete the ${policy.insurer} policy: ${err instanceof Error ? err.message : String(err)}`),
    });
  }

  function body() {
    if (isLoading) {
      return (
        <>
          <SkeletonCard lines={2} />
          <SkeletonList rows={3} />
        </>
      );
    }
    if (error) {
      return (
        <InlineAlert tone="error" action={<Button variant="ghost" size="sm" onPress={() => void refetch()}>Retry</Button>}>
          {`Could not load your policies: ${error.message}`}
        </InlineAlert>
      );
    }
    if (policies.length === 0) {
      return (
        <EmptyState
          illustration="insurance"
          title="No policies yet"
          description="Add your term, health or motor policies to see total cover and get premium due dates in one place."
          primaryAction={{ label: "Add policy", onPress: () => setSheet({ open: true }) }}
        />
      );
    }
    return (
      <>
        <View className="gap-4 rounded-card p-5" style={{ backgroundColor: hero.bg, borderWidth: theme.mode === "dark" ? 1 : 0, borderColor: theme.outlineVariant }}>
          <View className="gap-1">
            <AppText variant="labelLg" style={{ color: hero.muted }}>
              Life cover (term)
            </AppText>
            <AppText variant="displayMd" style={{ color: hero.fg }} numberOfLines={1} adjustsFontSizeToFit>
              {money(coverOf("Term"))}
            </AppText>
          </View>
          <View className="flex-row gap-3" style={{ borderTopWidth: 1, borderTopColor: hero.divider, paddingTop: 16 }}>
            {[
              { label: "Health cover", value: money(coverOf("Health"), true) },
              { label: "Premiums", value: money(premiums, true) },
              { label: "Due in 30 days", value: String(dueSoon.length) },
            ].map((s) => (
              <View key={s.label} className="flex-1 gap-1">
                <AppText variant="labelMd" style={{ color: hero.muted }}>
                  {s.label}
                </AppText>
                <AppText variant="monoMd" style={{ color: hero.fg }}>
                  {s.value}
                </AppText>
              </View>
            ))}
          </View>
        </View>
        <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
          {`Policies (${policies.length}) · next premium first`}
        </AppText>
        <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
          {policies.map((p, i) => (
            <View key={p.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}>
              <PolicyRow policy={p} today={today} onPress={() => setSheet({ open: true, policy: p })} />
            </View>
          ))}
        </View>
      </>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title="Insurance"
        actions={
          <Button size="sm" onPress={() => setSheet({ open: true })} leadingIcon={<Plus size={16} color={theme.onPrimary} />}>
            Add policy
          </Button>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {notice ? <InlineAlert tone="error">{notice}</InlineAlert> : null}
        {body()}
      </ScrollView>

      {sheet.open ? (
        <InsuranceSheet
          visible
          editing={sheet.policy ? toInput(sheet.policy) : undefined}
          onClose={() => setSheet({ open: false })}
          onSubmit={async (input) => {
            if (sheet.policy) {
              await updateInsurancePolicy({ id: sheet.policy.id, data: input });
              showToast("Policy updated");
            } else {
              await createInsurancePolicy(input);
              showToast("Policy added");
            }
          }}
          onDelete={sheet.policy ? () => setPendingDelete(sheet.policy ?? null) : undefined}
        />
      ) : null}

      <Dialog
        visible={pendingDelete !== null}
        title={`Delete the ${pendingDelete?.insurer ?? ""} policy?`}
        description="It is removed from your records and premium reminders. This cannot be undone."
        confirmLabel="Delete policy"
        cancelLabel="Keep it"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </SafeAreaView>
  );
}
