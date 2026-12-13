import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { GlobalLoader } from "@/components/common/GlobalLoader";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

export default function AuthLayout() {
  const { user, loading } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  if (loading) return <GlobalLoader />;

  if (user) {
    return <Redirect href="/dashboard" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reducedMotion ? "none" : "slide_from_right",
        animationDuration: 250,
      }}
    />
  );
}
