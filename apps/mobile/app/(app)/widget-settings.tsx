import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { requestPinWidget } from "react-native-android-widget";
import { CheckCircle2, LayoutGrid, Plus, Sparkles } from "lucide-react-native";
import { useAccounts } from "@/hooks/useAccounts";
import { useToast } from "@/contexts/ToastContext";
import { getWidgetDefaultAccounts, setWidgetDefaultAccounts, type WidgetDefaultAccounts } from "@/lib/widgetDefaultsStorage";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { Skeleton } from "@/components/common/Skeleton";
import { useTheme } from "@/theme/ThemeProvider";

const WIDGET_NAME = "QuickAdd";

function AccountPicker({
  label,
  description,
  accounts,
  loading,
  value,
  onChange,
}: {
  label: string;
  description: string;
  accounts: Array<{ id: string; name: string }>;
  loading: boolean;
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  return (
    <View className="gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4">
      <View>
        <AppText variant="titleMd">{label}</AppText>
        <AppText variant="bodyMd" className="text-on-surface-variant">
          {description}
        </AppText>
      </View>
      {loading ? <Skeleton className="h-9 w-full rounded-full" /> : null}
      {!loading && accounts.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="No default" selected={!value} onPress={() => onChange(undefined)} />
          {accounts.map((account) => (
            <Chip key={account.id} label={account.name} selected={value === account.id} onPress={() => onChange(account.id)} />
          ))}
        </ScrollView>
      ) : null}
      {!loading && accounts.length === 0 ? (
        <AppText variant="bodyMd" className="text-on-surface-variant">
          Add an account first in Accounts & budgets.
        </AppText>
      ) : null}
    </View>
  );
}

export default function WidgetSettingsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { data: accounts, isLoading: accountsLoading } = useAccounts(true);
  const [defaults, setDefaults] = useState<WidgetDefaultAccounts>({});
  const [pinned, setPinned] = useState(false);
  const [pinning, setPinning] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getWidgetDefaultAccounts()
      .then(setDefaults)
      .catch((err: unknown) => {
        const reason = err instanceof Error ? err.message : "storage is unavailable";
        showToast(`Could not load your saved widget accounts: ${reason}`, { tone: "error" });
      });
  }, [showToast]);

  const accountOptions = (accounts ?? []).map((a) => ({ id: a.id, name: a.name }));

  async function handleAddWidget() {
    setPinning(true);
    try {
      const accepted = await requestPinWidget({ widgetName: WIDGET_NAME });
      if (accepted) {
        setPinned(true);
        showToast("Opening your launcher's add-widget prompt…");
      } else {
        showToast("Your launcher doesn't support adding widgets this way — long-press your home screen and add it from there.", { tone: "error" });
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "the launcher refused the request";
      showToast(`Could not add the widget: ${reason}. Long-press your home screen and add it from there.`, { tone: "error" });
    } finally {
      setPinning(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      await setWidgetDefaultAccounts(defaults);
      showToast("Widget preferences saved");
    } catch (err) {
      const reason = err instanceof Error ? err.message : "storage is unavailable";
      showToast(`Could not save widget preferences: ${reason}`, { tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Home Screen Widgets" />
      <ScrollView
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
          Add a widget for instant logging and set which account it pre-fills.
        </AppText>

        <View className="gap-2">
          <AppText variant="labelLg" className="px-1 text-on-surface-variant" accessibilityRole="header">
            Add widget to home screen
          </AppText>
          <View className="gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <AppText variant="titleMd">Quick Log</AppText>
                <AppText variant="labelSm" className="text-on-surface-variant">
                  4×1 widget · instant expense entry
                </AppText>
              </View>
            </View>

            <View className="flex-row items-center gap-2 rounded-nested border border-outline-variant bg-surface-container-low p-2.5">
              <View className="size-7 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primaryContainer }}>
                <Sparkles size={15} color={theme.onPrimaryContainer} />
              </View>
              <AppText variant="bodyMd" className="flex-1 text-on-surface-variant" numberOfLines={1}>
                Quick log
              </AppText>
              <View className="size-7 items-center justify-center rounded-icon-badge border border-outline-variant">
                <Plus size={14} color={theme.foreground} />
              </View>
            </View>
            <AppText variant="labelSm" className="text-on-surface-variant">
              {"The + button opens the category picker (transaction, investment or cashbook). There's no in-widget voice entry yet — tap through to log by text."}
            </AppText>

            <Button
              variant={pinned ? "secondary" : "primary"}
              leadingIcon={pinned ? <CheckCircle2 size={18} color={theme.onSecondaryContainer} /> : <LayoutGrid size={18} color={theme.onPrimary} />}
              onPress={handleAddWidget}
              loading={pinning}
            >
              {pinned ? "Added to home screen" : "Add to home screen"}
            </Button>
          </View>
        </View>

        <View className="gap-2">
          <View className="px-1">
            <AppText variant="labelLg" className="text-on-surface-variant" accessibilityRole="header">
              Default accounts
            </AppText>
            <AppText variant="bodyMd" className="text-on-surface-variant">
              Which account is pre-selected when logging from a widget.
            </AppText>
          </View>
          <View className="gap-2.5">
            <AccountPicker
              label="Transactions"
              description="Used for the Quick Log widget's expense/income entries"
              accounts={accountOptions}
              loading={accountsLoading}
              value={defaults.transactionAccountId}
              onChange={(id) => setDefaults((d) => ({ ...d, transactionAccountId: id }))}
            />
            <AccountPicker
              label="Investments"
              description="Used for stock, mutual fund and SIP quick entries"
              accounts={accountOptions}
              loading={accountsLoading}
              value={defaults.investmentAccountId}
              onChange={(id) => setDefaults((d) => ({ ...d, investmentAccountId: id }))}
            />
            <AccountPicker
              label="Cashbook"
              description="Used for Gave / Got split entries"
              accounts={accountOptions}
              loading={accountsLoading}
              value={defaults.cashbookAccountId}
              onChange={(id) => setDefaults((d) => ({ ...d, cashbookAccountId: id }))}
            />
          </View>
        </View>

        <Button size="lg" onPress={handleSave} loading={saving}>
          Save widget preferences
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
