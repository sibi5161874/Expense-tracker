import { useEffect } from "react";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCallbackLoader } from "@/components/common/AuthCallbackLoader";

/** A link that never yields a session (opened twice, copied by hand) falls back to login. */
const CALLBACK_TIMEOUT_MS = 15000;

/** Landing route for moneymanager://auth/callback (Google sign-in, magic links). The
 * AuthContext deep-link handler exchanges the code; this screen waits for the result. */
export default function AuthCallback() {
  const { user, loading, passwordRecovery, callbackError } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (passwordRecovery) {
      router.replace("/reset-password");
      return;
    }
    if (user) {
      router.replace("/dashboard");
      return;
    }
    // Without a session yet, wait for the code exchange unless the link already failed; the
    // login screen shows `callbackError`.
    if (callbackError) router.replace("/login");
  }, [user, loading, passwordRecovery, callbackError]);

  useEffect(() => {
    const timeout = setTimeout(() => router.replace("/login"), CALLBACK_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, []);

  return <AuthCallbackLoader />;
}
