import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Check, Download, Trash2, Database, LogOut } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useThemePreference } from "@/hooks/useThemePreference";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useBudgetLimits } from "@/hooks/useBudgetLimits";
import { useAccountData } from "@/hooks/useAccountData";
import { usePrivacy } from "@/lib/privacy";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Dialog } from "@/components/common/Dialog";
import { InlineAlert } from "@/components/common/InlineAlert";
import { NumberField } from "@/components/common/NumberField";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { SettingsRow } from "@/components/common/SettingsRow";
import { SettingsSection } from "@/components/common/SettingsSection";
import { Switch } from "@/components/common/Switch";
import { TextField } from "@/components/common/TextField";
import { AnonymousUpgradeCard } from "@/components/settings/AnonymousUpgradeCard";
import { DeleteAccountSheet } from "@/components/settings/DeleteAccountSheet";
import { openQuickAddScreen } from "@/services/quickNotificationService";
import { clearGroqKey, getGroqKey, setGroqKey } from "@/lib/quickAddKey";
import { accents, type AccentKey } from "@/theme/tokens";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type Notice = { tone: "success" | "error"; text: string } | null;
type AppearanceValue = "light" | "dark" | "amoled";

const APPEARANCE_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "amoled", label: "AMOLED" },
];
const ACCENT_KEYS = Object.keys(accents) as AccentKey[];

function currentAppearance(theme: ResolvedTheme): AppearanceValue {
  if (theme.mode !== "dark") return "light";
  return theme.amoled ? "amoled" : "dark";
}

/** Turning "match device" off pins whichever mode is showing right now. */
function followDevicePreference(on: boolean, theme: ResolvedTheme): "system" | "light" | "dark" {
  if (on) return "system";
  return theme.mode === "dark" ? "dark" : "light";
}

function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function describeError(prefix: string, err: unknown): string {
  return `${prefix}: ${err instanceof Error ? err.message : String(err)}`;
}

function AccentSwatches() {
  const { theme, setAccent } = useTheme();
  return (
    <View className="flex-row gap-3">
      {ACCENT_KEYS.map((key) => {
        const definition = accents[key];
        const selected = theme.accent === key;
        return (
          <Pressable
            key={key}
            onPress={() => setAccent(key)}
            accessibilityRole="radio"
            accessibilityLabel={`${definition.label} accent`}
            accessibilityState={{ selected }}
            hitSlop={4}
            className="size-11 items-center justify-center rounded-full active:opacity-80"
            style={{ borderWidth: 2, borderColor: selected ? definition[theme.mode].primary : "transparent" }}
          >
            <View className="size-9 items-center justify-center rounded-full" style={{ backgroundColor: definition[theme.mode].primary }}>
              {selected ? <Check size={16} color={definition[theme.mode].onPrimary} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function FinancialProfileForm({ onSaved, onError }: { onSaved: () => void; onError: (message: string) => void }) {
  const { data: profile, saveProfile, isSaving } = useUserProfile();
  const [income, setIncome] = useState<number | undefined>(undefined);
  const [expense, setExpense] = useState<number | undefined>(undefined);
  const [dependents, setDependents] = useState<number | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (!profile) return;
    setIncome(profile.monthly_income ?? undefined);
    setExpense(profile.monthly_expense ?? undefined);
    setDependents(profile.number_of_dependents ?? 0);
    setFormKey((k) => k + 1);
  }, [profile]);

  async function handleSave() {
    try {
      await saveProfile({ monthly_income: income, monthly_expense: expense, number_of_dependents: Math.max(0, Math.round(dependents ?? 0)) });
      onSaved();
    } catch (err) {
      onError(describeError("Could not save your profile", err));
    }
  }

  return (
    <View key={formKey} className="gap-4 p-4">
      <NumberField label="Monthly income (₹)" value={income} onChange={setIncome} placeholder="75000" />
      <NumberField label="Monthly expense (₹)" value={expense} onChange={setExpense} placeholder="35000" />
      <NumberField
        label="Dependents"
        value={dependents}
        onChange={setDependents}
        helperText="Used by Financial essentials on the dashboard for emergency-fund and cover targets."
      />
      <Button onPress={handleSave} loading={isSaving} disabled={isSaving}>
        Save profile
      </Button>
    </View>
  );
}

function GroqKeyRow({ onNotice }: { onNotice: (notice: Notice) => void }) {
  const { theme } = useTheme();
  const [savedKey, setSavedKey] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");

  useEffect(() => {
    getGroqKey().then(setSavedKey, (err: unknown) => onNotice({ tone: "error", text: describeError("Could not read the saved Groq key", err) }));
  }, [onNotice]);

  async function save() {
    const trimmed = input.trim();
    if (!trimmed) return;
    try {
      await setGroqKey(trimmed);
      setSavedKey(trimmed);
      setInput("");
    } catch (err) {
      onNotice({ tone: "error", text: describeError("Could not save the Groq key", err) });
    }
  }

  async function remove() {
    try {
      await clearGroqKey();
      setSavedKey(undefined);
    } catch (err) {
      onNotice({ tone: "error", text: describeError("Could not remove the Groq key", err) });
    }
  }

  if (savedKey) {
    return (
      <SettingsRow
        label="Groq key"
        description={`${maskKey(savedKey)} · stored on this device only`}
        trailing={
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<Trash2 size={14} color={theme.destructive} />}
            onPress={remove}
          >
            Remove
          </Button>
        }
      />
    );
  }

  return (
    <View className="gap-3 p-4">
      <View className="gap-0.5">
        <AppText variant="bodyLg">AI parser (optional)</AppText>
        <AppText variant="bodyMd" className="text-on-surface-variant">
          Refines quick-add parsing when you are online. The key stays on this device. Free keys at console.groq.com.
        </AppText>
      </View>
      <TextField label="Groq API key" placeholder="gsk_..." value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} secureTextEntry />
      <Button variant="tonal" onPress={save} disabled={!input.trim()}>
        Save key
      </Button>
    </View>
  );
}

export default function SettingsScreen() {
  const { theme, setAmoled } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, isAnonymous, signOut } = useAuth();
  const { preference, setPreference } = useThemePreference();
  const { maskByDefault, setMaskByDefault } = usePrivacy();
  const { hasFeature } = useEntitlements();
  const { data: profile, saveProfile } = useUserProfile();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: budgets } = useBudgetLimits();
  const { busy, exportJson, seedDemoData, deleteAccount } = useAccountData();

  const [notice, setNotice] = useState<Notice>(null);
  const [confirmSeed, setConfirmSeed] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const canEmailReport = hasFeature("reportExport");
  const reportEmailEnabled = profile?.monthly_report_email_enabled ?? false;

  async function handleAppearanceChange(value: string) {
    if (value === "light") {
      await setPreference("light");
      await setAmoled(false);
      return;
    }
    await setPreference("dark");
    await setAmoled(value === "amoled");
  }

  async function handleReportEmail(enabled: boolean) {
    try {
      await saveProfile({ monthly_report_email_enabled: enabled });
      setNotice({
        tone: "success",
        text: enabled ? "Your overall report will be emailed on the 1st of every month." : "Monthly report emails are off.",
      });
    } catch (err) {
      setNotice({ tone: "error", text: describeError("Could not change report emails", err) });
    }
  }

  async function handleExport() {
    try {
      const filename = await exportJson();
      setNotice({ tone: "success", text: `Exported ${filename}.` });
    } catch (err) {
      setNotice({ tone: "error", text: describeError("Could not export your data", err) });
    }
  }

  async function handleSeed() {
    setConfirmSeed(false);
    try {
      await seedDemoData();
      setNotice({ tone: "success", text: "Demo data added across transactions, portfolio, assets, goals and cashbook." });
    } catch (err) {
      setNotice({ tone: "error", text: describeError("Could not add demo data", err) });
    }
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Settings" />
      <ScrollView
        bounces={false}
        overScrollMode="never"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {notice ? <InlineAlert tone={notice.tone}>{notice.text}</InlineAlert> : null}
        {isAnonymous ? <AnonymousUpgradeCard /> : null}

        <SettingsSection title="Appearance">
          <SettingsRow
            label="Theme"
            trailing={
              <View style={{ width: 236 }}>
                <SegmentedControl size="sm" options={APPEARANCE_OPTIONS} value={currentAppearance(theme)} onChange={handleAppearanceChange} />
              </View>
            }
          />
          <SettingsRow
            label="Match device theme"
            description="Switches between light and dark with your phone"
            trailing={<Switch value={preference === "system"} onValueChange={(on) => setPreference(followDevicePreference(on, theme))} />}
          />
          <SettingsRow label="Accent colour" trailing={<AccentSwatches />} />
        </SettingsSection>

        <SettingsSection title="Privacy">
          <SettingsRow
            label="Incognito mode default"
            description="Mask ₹ balances when the app opens"
            trailing={<Switch value={maskByDefault} onValueChange={setMaskByDefault} />}
          />
          <SettingsRow
            label="Monthly report email"
            description={canEmailReport ? "Overall report on the 1st, 06:00 IST" : "Pro: overall report emailed monthly"}
            trailing={
              canEmailReport ? (
                <Switch value={reportEmailEnabled} onValueChange={handleReportEmail} />
              ) : (
                <Button variant="outline" size="sm" onPress={() => router.push("/billing")}>
                  Upgrade
                </Button>
              )
            }
          />
        </SettingsSection>

        <SettingsSection title="Financial profile" description="Feeds the emergency-fund and insurance checks.">
          <FinancialProfileForm
            onSaved={() => setNotice({ tone: "success", text: "Financial profile saved." })}
            onError={(text) => setNotice({ tone: "error", text })}
          />
        </SettingsSection>

        <SettingsSection title="Accounts & budgets">
          <SettingsRow label={`Linked accounts (${accounts?.length ?? 0})`} showChevron onPress={() => router.push({ pathname: "/config", params: { tab: "accounts" } })} />
          <SettingsRow label={`Expense & income categories (${categories?.length ?? 0})`} showChevron onPress={() => router.push({ pathname: "/config", params: { tab: "categories" } })} />
          <SettingsRow label={`Monthly budget limits (${budgets?.length ?? 0})`} showChevron onPress={() => router.push({ pathname: "/config", params: { tab: "budgets" } })} />
          <SettingsRow label="Recurring transactions" description="Rent, salary, SIPs and subscriptions" showChevron onPress={() => router.push({ pathname: "/config", params: { tab: "recurring" } })} />
        </SettingsSection>

        <SettingsSection title="Quick add">
          <SettingsRow label="Quick-add overlay" description="Log an expense without opening the full app" showChevron onPress={openQuickAddScreen} />
          <GroqKeyRow onNotice={setNotice} />
        </SettingsSection>

        <SettingsSection title="Data & backup">
          <SettingsRow
            label="Export JSON backup"
            description="Everything in your account, as one file"
            onPress={handleExport}
            disabled={busy !== "idle"}
            trailing={<Download size={20} color={theme.primary} />}
          />
          {__DEV__ ? (
            <SettingsRow
              label="Add demo data"
              description="Sample transactions, holdings, assets and goals"
              onPress={() => setConfirmSeed(true)}
              disabled={busy !== "idle"}
              trailing={<Database size={20} color={theme.onSurfaceVariant} />}
            />
          ) : null}
          {!isAnonymous ? (
            <SettingsRow label="Delete account" destructive onPress={() => setShowDelete(true)} trailing={<Trash2 size={20} color={theme.destructive} />} />
          ) : null}
        </SettingsSection>

        <SettingsSection>
          <SettingsRow label="Sign out" destructive onPress={() => setConfirmSignOut(true)} trailing={<LogOut size={20} color={theme.destructive} />} />
        </SettingsSection>
      </ScrollView>

      {__DEV__ ? (
        <Dialog
          visible={confirmSeed}
          title="Add demo data?"
          description="Sample records are added alongside anything you already have. You can delete them one by one later."
          confirmLabel="Add demo data"
          cancelLabel="Cancel"
          onConfirm={handleSeed}
          onCancel={() => setConfirmSeed(false)}
        />
      ) : null}

      <Dialog
        visible={confirmSignOut}
        title="Sign out of KashMap?"
        description={isAnonymous ? "Guest data is lost when you sign out unless you add an email first." : "Sign in again to see your data on this device."}
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        destructive
        onConfirm={async () => {
          setConfirmSignOut(false);
          await signOut();
          router.replace("/login");
        }}
        onCancel={() => setConfirmSignOut(false)}
      />

      <DeleteAccountSheet
        visible={showDelete}
        email={user?.email ?? ""}
        deleting={busy === "deleting"}
        onClose={() => setShowDelete(false)}
        onConfirm={async (confirmEmail) => {
          await deleteAccount(confirmEmail);
          router.replace("/login");
        }}
      />
    </SafeAreaView>
  );
}
