import type { ReactNode } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { ArrowLeft, IndianRupee } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { tints } from "@/theme/tokens";
import { WEB_APP_URL } from "@/lib/webApi";

interface AuthShellProps {
  title: string;
  subtitle?: string;
  /** "brand" centres the KashMap mark above the title (login, signup); "plain" left-aligns
   * the title under a back link (forgot and reset password). */
  layout?: "brand" | "plain";
  back?: { label: string; onPress: () => void };
  showTerms?: boolean;
  children: ReactNode;
}

/** The mint glow behind the brand mark: a soft radial wash, since blur filters cost too much
 * on low-end Android. Decorative only. */
export function MintGlow() {
  const { theme } = useTheme();
  const opacity = theme.mode === "dark" ? 0.1 : 0.2;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: "absolute", top: -96, left: 0, right: 0, alignItems: "center" }}>
      <Svg width={420} height={320}>
        <Defs>
          <RadialGradient id="auth-mint-glow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={tints.mintGlow} stopOpacity={opacity} />
            <Stop offset="1" stopColor={tints.mintGlow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="210" cy="160" rx="210" ry="160" fill="url(#auth-mint-glow)" />
      </Svg>
    </View>
  );
}

function TermsFooter() {
  return (
    <AppText variant="bodyMd" className="text-center text-on-surface-variant">
      By continuing, you agree to KashMap's{" "}
      <AppText
        variant="bodyMd"
        className="text-on-surface underline"
        accessibilityRole="link"
        onPress={() => Linking.openURL(`${WEB_APP_URL}/terms`)}
      >
        Terms of service
      </AppText>{" "}
      and{" "}
      <AppText
        variant="bodyMd"
        className="text-on-surface underline"
        accessibilityRole="link"
        onPress={() => Linking.openURL(`${WEB_APP_URL}/privacy`)}
      >
        Privacy policy
      </AppText>
      .
    </AppText>
  );
}

/** Shared frame for every signed-out screen, matching the Stitch auth layouts. */
export function AuthShell({ title, subtitle, layout = "brand", back, showTerms = false, children }: AuthShellProps) {
  const { theme } = useTheme();
  const isBrand = layout === "brand";

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top", "bottom"]}>
      {isBrand && <MintGlow />}
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 24 }}
        >
          {back && (
            <Pressable
              onPress={back.onPress}
              accessibilityRole="link"
              className="-ml-2 min-h-[44px] flex-row items-center gap-1.5 self-start rounded-full px-2 active:opacity-70"
            >
              <ArrowLeft size={18} color={theme.onSurfaceVariant} />
              <AppText variant="labelMd" className="text-on-surface-variant">
                {back.label}
              </AppText>
            </Pressable>
          )}

          <View className="flex-1 justify-center py-8">
            <View className={isBrand ? "mb-6 items-center" : "mb-6"}>
              {isBrand && (
                <View
                  className="mb-4 h-12 w-12 items-center justify-center rounded-input"
                  style={{ backgroundColor: theme.primary }}
                  importantForAccessibility="no-hide-descendants"
                >
                  <IndianRupee size={24} color={theme.onPrimary} strokeWidth={2.25} />
                </View>
              )}
              <AppText variant="headlineLg" accessibilityRole="header" className={isBrand ? "text-center" : undefined}>
                {title}
              </AppText>
              {subtitle && (
                <AppText
                  variant="bodyLg"
                  className={isBrand ? "mt-2 max-w-[320px] text-center text-on-surface-variant" : "mt-2 text-on-surface-variant"}
                >
                  {subtitle}
                </AppText>
              )}
            </View>
            {children}
          </View>

          {showTerms && <TermsFooter />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** White form card with the 24dp radius and hairline used on every auth screen. */
export function AuthCard({ children }: { children: ReactNode }) {
  return <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">{children}</View>;
}
