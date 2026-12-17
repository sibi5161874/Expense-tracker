import { useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { router, type Href } from "expo-router";
import {
  ArrowLeft,
  ChevronRight,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  LogOut,
  MessageSquare,
  Settings,
  Sliders,
  type LucideIcon,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Dialog } from "@/components/common/Dialog";
import { IconButton } from "@/components/common/IconButton";
import { usePrivacy } from "@/lib/privacy";

const BRAND_LOGO = require("../../../assets/logo.webp");
/** Sized with `style`, not className: NativeWind's className isn't applied to a core <Image>
 * here, so the logo rendered at its 750px intrinsic size and covered the dashboard hero. */
const BRAND_LOGO_STYLE = { width: 32, height: 32, borderRadius: 6 } as const;

interface AppHeaderProps {
  /** Page title. Omit on the dashboard to show the KashMap brand lockup. */
  title?: string;
  /** Second line under the title (a greeting, a ticker's full name). */
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  /** Trailing actions. Defaults to the Incognito toggle and the account menu. */
  actions?: ReactNode;
}

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function displayNameFrom(email: string | undefined): string | undefined {
  if (!email) return undefined;
  const local = email.split("@")[0]?.split(/[._-]/)[0];
  if (!local) return undefined;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** Toggles Incognito masking for every AmountText on screen. */
export function IncognitoToggle() {
  const { theme } = useTheme();
  const { masked, toggleMasked } = usePrivacy();
  const Icon = masked ? EyeOff : Eye;
  return (
    <IconButton
      onPress={toggleMasked}
      accessibilityLabel={masked ? "Show amounts" : "Hide amounts"}
      accessibilityState={{ selected: masked }}
     icon={<Icon size={20} color={theme.onSurfaceVariant} />} />
  );
}

/**
 * Stitch 56dp header on a translucent surface with a hairline bottom edge. Three shapes:
 * brand lockup (dashboard), tab-root title, and back-arrow inner page.
 */
export function AppHeader({ title, subtitle, showBack, onBack, actions }: AppHeaderProps) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const isBrand = !title;
  const name = user?.is_anonymous ? undefined : displayNameFrom(user?.email);
  const brandSubtitle = name ? `${greetingFor(new Date())}, ${name}` : greetingFor(new Date());

  function handleBack() {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/more");
  }

  return (
    <>
      <View
        accessibilityRole="header"
        className="flex-row items-center justify-between gap-2 px-4"
        style={{
          height: 56,
          backgroundColor: `${theme.background}D9`,
          borderBottomWidth: 1,
          borderBottomColor: theme.outlineVariant,
        }}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          {showBack && (
            <IconButton onPress={handleBack} accessibilityLabel="Go back" icon={<ArrowLeft size={22} color={theme.onSurface} />} />
          )}
          {isBrand && (
            <Image
              source={BRAND_LOGO}
              resizeMode="cover"
              style={BRAND_LOGO_STYLE}
              accessibilityIgnoresInvertColors
              importantForAccessibility="no-hide-descendants"
            />
          )}
          <View className="min-w-0 flex-1">
            <AppText variant="titleMd" numberOfLines={1}>
              {title ?? "KashMap"}
            </AppText>
            {(subtitle ?? (isBrand ? brandSubtitle : undefined)) && (
              <AppText variant="labelSm" className="text-on-surface-variant" numberOfLines={1}>
                {subtitle ?? brandSubtitle}
              </AppText>
            )}
          </View>
        </View>

        <View className="flex-row items-center gap-1">
          {actions ?? (
            <>
              <IncognitoToggle />
              <AccountButton onPress={() => setMenuOpen(true)} email={user?.email} />
            </>
          )}
        </View>
      </View>

      <AccountMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

function AccountButton({ onPress, email }: { onPress: () => void; email: string | undefined }) {
  const { theme } = useTheme();
  const initials = (email ?? "G").slice(0, 1).toUpperCase();
  return (
    <IconButton
      onPress={onPress}
      accessibilityLabel="Account menu"
      icon={
        <View
          className="h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.primaryContainer }}
        >
          <AppText className="text-sm font-semibold" style={{ color: theme.onPrimaryContainer }}>
            {initials}
          </AppText>
        </View>
      }
    />
  );
}

interface MenuEntry {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  href: Href;
}

const MENU_ENTRIES: MenuEntry[] = [
  { icon: Sliders, title: "Config", subtitle: "Accounts, categories, budgets, recurring", href: "/config" },
  { icon: Settings, title: "Settings", subtitle: "Theme, accent, privacy, data", href: "/settings" },
  { icon: CreditCard, title: "Billing", subtitle: "Plan, trial and lifetime status", href: "/billing" },
  { icon: Compass, title: "App tour", subtitle: "Replay the walkthrough", href: "/onboarding" },
  { icon: MessageSquare, title: "Feedback", subtitle: "Report a bug or request a feature", href: "/feedback" },
];

function AccountMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { theme } = useTheme();
  const { user, signOut } = useAuth();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const label = user?.is_anonymous ? "Guest session" : user?.email ?? "Signed in";

  function navigate(href: Href) {
    onClose();
    router.push(href);
  }

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Account menu">
        <View className="px-4 pb-2">
          <AppText variant="titleMd" numberOfLines={1}>
            {label}
          </AppText>
          <AppText variant="labelMd" className="text-on-surface-variant">
            {user?.is_anonymous ? "Data stays on this guest account until you sign up" : "Personal account"}
          </AppText>
        </View>
        <ScrollView bounces={false} overScrollMode="never" style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}>
          {MENU_ENTRIES.map((entry) => (
            <MenuRow key={entry.title} entry={entry} onPress={() => navigate(entry.href)} />
          ))}
          <View className="mx-2 my-2 h-px" style={{ backgroundColor: theme.outlineVariant }} />
          <Pressable
            onPress={() => {
              onClose();
              setConfirmSignOut(true);
            }}
            accessibilityRole="button"
            className="min-h-[52px] flex-row items-center gap-3 rounded-nested px-3 active:opacity-80"
          >
            <View
              className="h-10 w-10 items-center justify-center rounded-icon-badge"
              style={{ backgroundColor: theme.destructiveSubtle }}
            >
              <LogOut size={18} color={theme.destructive} />
            </View>
            <AppText className="text-[15px] font-medium" style={{ color: theme.destructive }}>
              Sign out
            </AppText>
          </Pressable>
        </ScrollView>
      </BottomSheet>

      <Dialog
        visible={confirmSignOut}
        title="Sign out of KashMap?"
        description="You will need to sign in again to see your data on this device."
        confirmLabel="Sign out"
        cancelLabel="Cancel"
        destructive
        onConfirm={async () => {
          setConfirmSignOut(false);
          await signOut();
          router.replace("/login");
        }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </>
  );
}

function MenuRow({ entry, onPress }: { entry: MenuEntry; onPress: () => void }) {
  const { theme } = useTheme();
  const Icon = entry.icon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-[56px] flex-row items-center gap-3 rounded-nested px-3 active:opacity-80"
    >
      <View
        className="h-10 w-10 items-center justify-center rounded-icon-badge"
        style={{ backgroundColor: theme.primaryContainer }}
      >
        <Icon size={20} color={theme.onPrimaryContainer} />
      </View>
      <View className="flex-1">
        <AppText className="text-[15px] font-medium">{entry.title}</AppText>
        <AppText variant="labelMd" className="text-on-surface-variant" numberOfLines={1}>
          {entry.subtitle}
        </AppText>
      </View>
      <ChevronRight size={18} color={theme.onSurfaceVariant} />
    </Pressable>
  );
}
