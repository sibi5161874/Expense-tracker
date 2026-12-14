import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bike,
  Bitcoin,
  Building2,
  Clock,
  Coins,
  CreditCard,
  Gem,
  HandCoins,
  Landmark,
  PiggyBank,
  Plus,
  ScrollText,
  ShieldCheck,
  Sprout,
  type LucideIcon,
} from "lucide-react-native";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Dialog } from "@/components/common/Dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SkeletonList } from "@/components/common/Skeleton";
import { AssetForm } from "@/components/assets/AssetForm";
import { useAssetClasses, type AssetClassState } from "@/hooks/useAssetClasses";
import { useNetWorth } from "@/hooks/useNetWorth";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import {
  ASSET_CLASSES,
  ASSET_CLASS_COUNT,
  ASSET_CLASS_ORDER,
  type AssetClassKey,
  type AssetFlagTone,
  type AssetRowView,
} from "@/lib/assetRows";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const CLASS_ICON: Record<AssetClassKey, LucideIcon> = {
  fd: Landmark,
  rd: PiggyBank,
  ppf: ShieldCheck,
  epf: Building2,
  nps: Sprout,
  ssy: HandCoins,
  nsc: ScrollText,
  sgb: Coins,
  gold: Gem,
  realEstate: Building2,
  vehicles: Bike,
  crypto: Bitcoin,
  ulip: ShieldCheck,
  loans: CreditCard,
};

type SheetState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; id: string };

function flagColors(tone: AssetFlagTone, theme: ResolvedTheme): { bg: string; fg: string } {
  switch (tone) {
    case "warning":
      return { bg: theme.warningSubtle, fg: theme.warning };
    case "success":
      return { bg: theme.primaryContainer, fg: theme.onPrimaryContainer };
    default:
      return { bg: theme.surfaceContainer, fg: theme.onSurfaceVariant };
  }
}

/** "fixed deposits" in running text, but acronyms such as NSC and PPF stay upper-case. */
function inlineLabel(label: string): string {
  return label === label.toUpperCase() ? label : label.toLowerCase();
}

function changeClass(change: number): string {
  if (change > 0) return "text-success";
  if (change < 0) return "text-destructive";
  return "text-on-surface-variant";
}

function AssetRow({
  row,
  classKey,
  highlighted,
  onPress,
}: {
  row: AssetRowView;
  classKey: AssetClassKey;
  highlighted: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const Icon = CLASS_ICON[classKey];
  const liability = ASSET_CLASSES[classKey].liability;
  const tile = liability
    ? { bg: theme.destructiveSubtle, fg: theme.destructive }
    : { bg: highlighted ? theme.primaryContainer : theme.surfaceContainer, fg: highlighted ? theme.onPrimaryContainer : theme.foreground };
  const flag = row.flag ? flagColors(row.flag.tone, theme) : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.title}, ${money(row.value)}. Edit`}
      className="flex-row gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4 active:bg-surface-container-low"
    >
      <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: tile.bg }}>
        <Icon size={20} color={tile.fg} />
      </View>
      <View className="flex-1 gap-1">
        <AppText variant="titleMd" numberOfLines={2}>
          {row.title}
        </AppText>
        {row.detail ? (
          <AppText variant="monoSm" className="text-on-surface-variant">
            {row.detail}
          </AppText>
        ) : null}
        {row.flag && flag ? (
          <View className="mt-1 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: flag.bg }}>
            {row.flag.tone === "warning" ? <Clock size={13} color={flag.fg} /> : null}
            <AppText variant="labelMd" style={{ color: flag.fg }}>
              {row.flag.label}
            </AppText>
          </View>
        ) : null}
      </View>
      <View className="items-end gap-1">
        <AmountText
          value={row.value}
          colorBySign={false}
          variant="monoMd"
          className={liability ? "text-destructive" : "text-on-surface"}
        />
        {row.change !== null ? (
          <AppText variant="monoSm" className={changeClass(row.change)}>
            {`${row.change > 0 ? "+" : ""}${money(row.change)}`}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

function ClassSection({
  classKey,
  state,
  onEdit,
  onAdd,
}: {
  classKey: AssetClassKey;
  state: AssetClassState;
  onEdit: (id: string) => void;
  onAdd: () => void;
}) {
  const money = useMoneyFormatter();
  const meta = ASSET_CLASSES[classKey];
  const count = state.rows.length;

  return (
    <View className="gap-3">
      <View className="flex-row items-baseline justify-between gap-3 px-1">
        <AppText variant="titleLg" accessibilityRole="header">{meta.label}</AppText>
        {count > 0 ? (
          <AppText variant="monoSm" className="text-on-surface-variant">
            {`${count} ${count === 1 ? "entry" : "entries"} · ${money(state.total)}`}
          </AppText>
        ) : null}
      </View>

      {state.error ? <InlineAlert tone="error">{`Could not load ${inlineLabel(meta.label)}: ${state.error.message}`}</InlineAlert> : null}
      {state.isLoading ? <SkeletonList rows={3} /> : null}

      {!state.isLoading && !state.error && count === 0 ? (
        <EmptyState
          illustration="assets"
          title={`No ${inlineLabel(meta.label)} yet`}
          description={
            meta.liability
              ? "Add home, car or personal loans so net worth subtracts what you owe."
              : "Add one here and it counts toward your net worth straight away."
          }
          primaryAction={{ label: `Add ${meta.noun}`, onPress: onAdd }}
        />
      ) : null}

      {state.rows.map((row, index) => (
        <AssetRow key={row.id} row={row} classKey={classKey} highlighted={index === 0} onPress={() => onEdit(row.id)} />
      ))}
    </View>
  );
}

export default function AssetsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const classes = useAssetClasses();
  const { data: netWorth } = useNetWorth();
  const firstWithEntries = ASSET_CLASS_ORDER.find((key) => classes[key].rows.length > 0);
  const [picked, setPicked] = useState<AssetClassKey | null>(null);
  const selected = picked ?? firstWithEntries ?? "fd";
  const state = classes[selected];
  const meta = ASSET_CLASSES[selected];

  const [sheet, setSheet] = useState<SheetState>({ mode: "closed" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const { refreshing, onRefresh } = usePullToRefresh(() => queryClient.invalidateQueries());

  const editingId = sheet.mode === "edit" ? sheet.id : null;
  const totalAssets = netWorth ? netWorth.netWorth + netWorth.liabilitiesTotal : 0;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title="Assets"
        actions={
          <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: theme.surfaceContainer }}>
            <AppText variant="labelMd" className="text-on-surface-variant">{`${ASSET_CLASS_COUNT} classes`}</AppText>
          </View>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 96, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {netWorth ? (
          <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
            <View className="gap-1">
              <AppText variant="labelLg" className="text-on-surface-variant">Net asset value</AppText>
              <AmountText value={netWorth.netWorth} colorBySign={false} variant="displayMd" className="text-on-surface" />
            </View>
            <View className="flex-row border-t border-outline-variant" style={{ paddingTop: 16 }}>
              <View className="flex-1 gap-0.5">
                <AppText variant="labelMd" className="text-on-surface-variant">Total assets</AppText>
                <AmountText value={totalAssets} colorBySign={false} variant="monoMd" className="text-success" />
              </View>
              <View className="flex-1 gap-0.5 border-l border-outline-variant" style={{ paddingLeft: 16 }}>
                <AppText variant="labelMd" className="text-on-surface-variant">Liabilities</AppText>
                <AmountText
                  value={netWorth.liabilitiesTotal}
                  colorBySign={false}
                  variant="monoMd"
                  className={netWorth.liabilitiesTotal > 0 ? "text-destructive" : "text-on-surface"}
                />
              </View>
            </View>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16 }}>
          <View style={{ width: 8 }} />
          {ASSET_CLASS_ORDER.map((key) => (
            <Chip key={key} label={ASSET_CLASSES[key].label} selected={selected === key} onPress={() => setPicked(key)} />
          ))}
          <View style={{ width: 8 }} />
        </ScrollView>

        <ClassSection
          classKey={selected}
          state={state}
          onEdit={(id) => setSheet({ mode: "edit", id })}
          onAdd={() => setSheet({ mode: "create" })}
        />
      </ScrollView>

      {state.rows.length > 0 ? (
        <View style={{ position: "absolute", right: 16, bottom: Math.max(insets.bottom, 16) + 8 }}>
          <Button size="lg" leadingIcon={<Plus size={18} color={theme.onPrimary} />} onPress={() => setSheet({ mode: "create" })}>
            {`Add ${meta.noun}`}
          </Button>
        </View>
      ) : null}

      <AssetForm
        key={`${selected}-${editingId ?? "new"}-${sheet.mode}`}
        visible={sheet.mode !== "closed"}
        noun={meta.noun}
        editing={editingId !== null}
        schema={state.schema}
        fields={state.fields}
        defaultValues={state.defaultsFor(editingId)}
        onClose={() => setSheet({ mode: "closed" })}
        onSubmit={async (data) => {
          await state.save(editingId, data);
          showToast(editingId ? "Changes saved" : "Asset added");
        }}
        onDelete={editingId ? () => setConfirmDeleteId(editingId) : undefined}
      />

      <Dialog
        visible={confirmDeleteId !== null}
        title={`Delete this ${meta.noun}?`}
        description="It is removed from your net worth and reports. This cannot be undone."
        confirmLabel={`Delete ${meta.noun}`}
        cancelLabel="Keep it"
        destructive
        onConfirm={() => {
          if (confirmDeleteId) state.remove(confirmDeleteId);
          setConfirmDeleteId(null);
          setSheet({ mode: "closed" });
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </SafeAreaView>
  );
}
