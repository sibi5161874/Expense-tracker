import { useState } from "react";
import { View, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Trash2, Layers, Landmark } from "lucide-react-native";
import {
  useFixedDeposits,
  useGoldAssets,
  useLoanLiabilities,
  useEpfAccounts,
  useNpsAccounts,
  useSsyAccounts,
  useSgbHoldings,
  useUlipPolicies,
  useRealEstate,
  usePpfAccounts,
  useRecurringDeposits,
  useNscCertificates,
  useVehicles,
  useCryptoAssets,
} from "@/hooks/useAssets";

import { AppText } from "@/components/common/AppText";
import { AppHeader } from "@/components/common/AppHeader";
import { Dialog } from "@/components/common/Dialog";
import { formatINR } from "@repo/shared/utils";
import { useNetWorth } from "@/hooks/useNetWorth";
import { Chip } from "@/components/common/Chip";
import { useTheme } from "@/theme/ThemeProvider";

const ASSET_TYPES = [
  "Fixed Deposits",
  "Gold",
  "Loans & Liabilities",
  "EPF",
  "PPF",
  "NPS",
  "SGB",
  "Real Estate",
  "Crypto",
  "Recurring Deposits",
  "Vehicles",
  "SSY",
  "ULIP",
  "NSC",
] as const;

type AssetType = typeof ASSET_TYPES[number];

interface GenericAssetRecord {
  id: string;
  bank_name?: string;
  name?: string;
  property_name?: string;
  symbol?: string;
  insurer?: string;
  account_number?: string;
  policy_number?: string;
  registration_number?: string;
  current_balance?: number;
  current_value?: number;
  principal_amount?: number;
  amount?: number;
}

export default function AssetsScreen() {
  const { theme } = useTheme();
  const [selectedType, setSelectedType] = useState<AssetType>("Fixed Deposits");

  const fd = useFixedDeposits();
  const gold = useGoldAssets();
  const loan = useLoanLiabilities();
  const epf = useEpfAccounts();
  const ppf = usePpfAccounts();
  const nps = useNpsAccounts();
  const sgb = useSgbHoldings();
  const re = useRealEstate();
  const crypto = useCryptoAssets();
  const rd = useRecurringDeposits();
  const veh = useVehicles();
  const ssy = useSsyAccounts();
  const ulip = useUlipPolicies();
  const nsc = useNscCertificates();

  function getCurrentData(): { data: GenericAssetRecord[]; isLoading: boolean; deleteId: (id: string) => void } {
    switch (selectedType) {
      case "Fixed Deposits":
        return { data: (fd.data ?? []) as GenericAssetRecord[], isLoading: fd.isLoading, deleteId: (id) => fd.deleteFixedDeposit(id) };
      case "Gold":
        return { data: (gold.data ?? []) as GenericAssetRecord[], isLoading: gold.isLoading, deleteId: (id) => gold.deleteGold(id) };
      case "Loans & Liabilities":
        return { data: (loan.data ?? []) as GenericAssetRecord[], isLoading: loan.isLoading, deleteId: (id) => loan.deleteLoanLiability(id) };
      case "EPF":
        return { data: (epf.data ?? []) as GenericAssetRecord[], isLoading: epf.isLoading, deleteId: (id) => epf.deleteEpfAccount(id) };
      case "PPF":
        return { data: (ppf.data ?? []) as GenericAssetRecord[], isLoading: ppf.isLoading, deleteId: (id) => ppf.deletePpfAccount(id) };
      case "NPS":
        return { data: (nps.data ?? []) as GenericAssetRecord[], isLoading: nps.isLoading, deleteId: (id) => nps.deleteNpsAccount(id) };
      case "SGB":
        return { data: (sgb.data ?? []) as GenericAssetRecord[], isLoading: sgb.isLoading, deleteId: (id) => sgb.deleteSgbHolding(id) };
      case "Real Estate":
        return { data: (re.data ?? []) as GenericAssetRecord[], isLoading: re.isLoading, deleteId: (id) => re.deleteRealEstate(id) };
      case "Crypto":
        return { data: (crypto.data ?? []) as GenericAssetRecord[], isLoading: crypto.isLoading, deleteId: (id) => crypto.deleteCryptoAsset(id) };
      case "Recurring Deposits":
        return { data: (rd.data ?? []) as GenericAssetRecord[], isLoading: rd.isLoading, deleteId: (id) => rd.deleteRecurringDeposit(id) };
      case "Vehicles":
        return { data: (veh.data ?? []) as GenericAssetRecord[], isLoading: veh.isLoading, deleteId: (id) => veh.deleteVehicle(id) };
      case "SSY":
        return { data: (ssy.data ?? []) as GenericAssetRecord[], isLoading: ssy.isLoading, deleteId: (id) => ssy.deleteSsyAccount(id) };
      case "ULIP":
        return { data: (ulip.data ?? []) as GenericAssetRecord[], isLoading: ulip.isLoading, deleteId: (id) => ulip.deleteUlipPolicy(id) };
      case "NSC":
        return { data: (nsc.data ?? []) as GenericAssetRecord[], isLoading: nsc.isLoading, deleteId: (id) => nsc.deleteNscCertificate(id) };
    }
  }

  const { data: list, isLoading, deleteId } = getCurrentData();

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const { data: netWorth } = useNetWorth();

  const rows = list.map((item) => ({
    id: item.id,
    title: item.bank_name || item.name || item.property_name || item.symbol || item.insurer || "Asset record",
    subtitle: item.account_number || item.policy_number || item.registration_number || "",
    value: Number(item.current_balance || item.current_value || item.principal_amount || item.amount || 0),
  }));
  const sectionTotal = rows.reduce((sum, row) => sum + row.value, 0);
  const isLiability = selectedType === "Loans & Liabilities";
  const totalAssets = netWorth ? netWorth.netWorth + netWorth.liabilitiesTotal : 0;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Assets</AppText>
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: theme.surfaceContainer }}>
            <AppText className="text-xs font-medium text-muted-foreground">{ASSET_TYPES.length} classes</AppText>
          </View>
        </View>

        {netWorth && (
          <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
            <View className="gap-1">
              <AppText className="text-sm text-muted-foreground">Net asset value</AppText>
              <AppText
                style={{ fontSize: 30, lineHeight: 36, fontWeight: "600", color: theme.foreground, fontVariant: ["tabular-nums"] }}
              >
                {formatINR(netWorth.netWorth)}
              </AppText>
            </View>
            <View className="flex-row border-t pt-3" style={{ borderTopColor: theme.border }}>
              <View className="flex-1 gap-0.5">
                <AppText className="text-xs text-muted-foreground">Total assets</AppText>
                <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.success, fontVariant: ["tabular-nums"] }}>
                  {formatINR(totalAssets)}
                </AppText>
              </View>
              <View className="flex-1 gap-0.5 pl-3" style={{ borderLeftWidth: 1, borderLeftColor: theme.border }}>
                <AppText className="text-xs text-muted-foreground">Liabilities</AppText>
                <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.destructive, fontVariant: ["tabular-nums"] }}>
                  {formatINR(netWorth.liabilitiesTotal)}
                </AppText>
              </View>
            </View>
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {ASSET_TYPES.map((type) => (
            <Chip key={type} label={type} selected={selectedType === type} onPress={() => setSelectedType(type)} activeColor={theme.primary} />
          ))}
        </ScrollView>

        <View className="gap-3">
          <View className="flex-row items-center justify-between px-1">
            <AppText className="text-lg font-semibold text-foreground">{selectedType}</AppText>
            <AppText className="text-sm text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {rows.length} {rows.length === 1 ? "entry" : "entries"} · {formatINR(sectionTotal)}
            </AppText>
          </View>

          {isLoading && (
            <View className="items-center py-4">
              <ActivityIndicator size="small" color={theme.primary} />
            </View>
          )}

          {rows.length === 0 && !isLoading ? (
            <View className="items-center justify-center gap-2 p-8">
              <View className="size-12 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primaryContainer }}>
                <Layers size={22} color={theme.primary} />
              </View>
              <AppText className="text-base font-semibold text-foreground">Nothing in {selectedType} yet</AppText>
              <AppText className="text-center text-sm text-muted-foreground">
                Records you add on the web app show up here.
              </AppText>
            </View>
          ) : (
            <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
              {rows.map((row, index) => (
                <View
                  key={row.id}
                  className="min-h-[68px] flex-row items-center gap-3 pl-4 pr-1"
                  style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.border }}
                >
                  <View
                    className="size-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: isLiability ? theme.destructiveSubtle : theme.surfaceContainer }}
                  >
                    <Landmark size={18} color={isLiability ? theme.destructive : theme.foreground} />
                  </View>
                  <View className="flex-1 gap-0.5 py-3">
                    <AppText className="text-sm font-semibold text-foreground" numberOfLines={1}>
                      {row.title}
                    </AppText>
                    {row.subtitle ? (
                      <AppText className="text-xs text-muted-foreground" numberOfLines={1}>
                        {row.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                  <AppText
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color: isLiability ? theme.destructive : theme.foreground,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatINR(row.value)}
                  </AppText>
                  <Pressable
                    onPress={() => setDeleteTargetId(row.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${row.title}`}
                    className="size-11 items-center justify-center rounded-full active:bg-destructive/15"
                  >
                    <Trash2 size={16} color={theme.mutedForeground} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <Dialog
        visible={!!deleteTargetId}
        title="Delete this record?"
        description="The record is removed from your net worth. You cannot undo this."
        confirmLabel="Delete record"
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (deleteTargetId) deleteId(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </SafeAreaView>
  );
}
