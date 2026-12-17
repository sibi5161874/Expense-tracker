import "../global.css";
import { useEffect } from "react";
import { View } from "react-native";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { CrimsonPro_600SemiBold } from "@expo-google-fonts/crimson-pro/600SemiBold";
import { SourceCodePro_500Medium } from "@expo-google-fonts/source-code-pro/500Medium";
import { SourceCodePro_600SemiBold } from "@expo-google-fonts/source-code-pro/600SemiBold";
import { AuthProvider } from "@/contexts/AuthContext";
import { QueryProvider } from "@/lib/QueryProvider";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { OfflineBanner } from "@/components/common/OfflineBanner";
import { RestoredWriteFailureNotifier } from "@/components/common/RestoredWriteFailureNotifier";
import { loadThemePreference } from "@/lib/themePreference";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { PrivacyProvider } from "@/lib/privacy";
import { ToastProvider } from "@/contexts/ToastContext";

/** Root-level catch-all — expo-router wraps the whole app in this when any screen throws. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <View className="flex-1 items-center justify-center gap-4 bg-background p-8">
          <AppText variant="titleLg" className="text-center" accessibilityRole="header">
            This screen stopped working
          </AppText>
          <AppText variant="bodyMd" className="text-center text-on-surface-variant">
            {`Your data is safe. Error: ${error.message}`}
          </AppText>
          <Button onPress={retry}>Reload screen</Button>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { theme } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 150,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen
          name="quick-add"
          options={{
            presentation: "transparentModal",
            animation: "fade",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
      </Stack>
      <OfflineBanner />
      <RestoredWriteFailureNotifier />
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
    </View>
  );
}

export default function RootLayout() {
  // Applies the user's saved light/dark/system choice before anything else renders —
  // otherwise every screen would briefly flash the OS default first.
  useEffect(() => {
    loadThemePreference();
  }, []);

  // Gated on fontError too: a failed font load must fall through to the OS font, never a
  // blank screen. Weights are imported by subpath so only these 7 files are bundled.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    CrimsonPro_600SemiBold,
    SourceCodePro_500Medium,
    SourceCodePro_600SemiBold,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryProvider>
          <AuthProvider>
            <PrivacyProvider>
              <ToastProvider>
                <AppContent />
              </ToastProvider>
            </PrivacyProvider>
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
