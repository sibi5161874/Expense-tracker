import { Redirect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { GlobalLoader } from "@/components/common/GlobalLoader";

export default function RootIndex() {
  const { user, loading: authLoading } = useAuth();
  if (authLoading) return <GlobalLoader />;

  if (user) {
    return <Redirect href="/dashboard" />;
  }

  return <Redirect href="/onboarding" />;
}
