import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useGenerateRecurringTransactions } from "@/hooks/useGenerateRecurringTransactions";
import { GlobalLoader } from "@/components/common/GlobalLoader";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

/**
 * Authenticated app stack: hosts the bottom-tab group `(tabs)` at the root and pushes
 * secondary screens (`settings`, `reports`, `config`, `goals`, etc.) onto a native stack
 * so hardware back and header back always unwind one screen at a time.
 */
export default function AppLayout() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();
  useUserProfile();
  useGenerateRecurringTransactions();

  const reducedMotion = usePrefersReducedMotion();

  if (loading) return <GlobalLoader />;

  if (!user) {
    return <Redirect href="/login" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reducedMotion ? "none" : "slide_from_right",
        animationDuration: 180,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "none" }} />
    </Stack>
  );
}
