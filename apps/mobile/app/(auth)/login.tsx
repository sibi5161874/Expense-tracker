import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, View, type TextInput } from "react-native";
import { router } from "expo-router";
import { Lock, UserRound } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { AuthCard, AuthShell } from "@/components/auth/AuthShell";
import { GoogleMark } from "@/components/auth/GoogleMark";
import { useTheme } from "@/theme/ThemeProvider";
import { WEB_APP_URL } from "@/lib/webApi";

type PendingAction = "password" | "google" | "guest" | null;

const OFFLINE_MESSAGE = "You're offline. Connect to the internet to sign in.";

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function LoginScreen() {
  const { theme } = useTheme();
  const isOnline = useNetworkStatus();
  const { user, loading: authLoading, signIn, signInAnonymously, signInWithGoogle, callbackError, clearCallbackError } =
    useAuth();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);

  useEffect(() => {
    if (!authLoading && user) router.replace("/dashboard");
  }, [user, authLoading]);

  useEffect(() => {
    if (!callbackError) return;
    setError(callbackError);
    clearCallbackError();
  }, [callbackError, clearCallbackError]);

  async function run(action: Exclude<PendingAction, null>, task: () => Promise<{ error: { message: string } | null }>, fallback: string) {
    if (!isOnline) {
      setError(OFFLINE_MESSAGE);
      return;
    }
    setError(null);
    setPending(action);
    try {
      const { error: authError } = await task();
      if (authError) setError(authError.message);
    } catch (caught: unknown) {
      setError(messageFrom(caught, fallback));
    } finally {
      setPending(null);
    }
  }

  function handleLogin() {
    if (!email.trim() || !password) {
      setError("Enter your email and password to sign in.");
      return;
    }
    run("password", () => signIn(email.trim(), password), "Could not sign in. Check your connection and retry.");
  }

  const busy = pending !== null;

  return (
    <AuthShell title="Welcome to KashMap" subtitle="Private, encrypted net-worth tracking built for calm daily review." showTerms>
      <View className="gap-6">
        <SegmentedControl
          options={[
            { label: "Sign in", value: "signin" },
            { label: "Create account", value: "signup" },
          ]}
          value="signin"
          onChange={(value) => {
            if (value === "signup") router.replace("/signup");
          }}
        />

        <AuthCard>
          {!isOnline && <InlineAlert tone="offline">{OFFLINE_MESSAGE}</InlineAlert>}
          {error && isOnline && <InlineAlert tone="error">{error}</InlineAlert>}

          <TextField
            label="Email address"
            placeholder="you@domain.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <TextField
            ref={passwordRef}
            label="Password"
            placeholder="Your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleLogin}
            labelAccessory={
              <Pressable onPress={() => router.push("/forgot-password")} hitSlop={10} accessibilityRole="link">
                <AppText variant="labelLg" className="text-primary">
                  Forgot password?
                </AppText>
              </Pressable>
            }
          />

          <Button onPress={handleLogin} loading={pending === "password"} disabled={busy}>
            Sign in
          </Button>

          <View className="flex-row items-center gap-3" importantForAccessibility="no-hide-descendants">
            <View className="h-px flex-1" style={{ backgroundColor: theme.outlineVariant }} />
            <AppText variant="labelMd" className="text-on-surface-variant">
              or
            </AppText>
            <View className="h-px flex-1" style={{ backgroundColor: theme.outlineVariant }} />
          </View>

          <Button
            variant="outline"
            onPress={() => run("google", signInWithGoogle, "Could not open Google sign-in.")}
            loading={pending === "google"}
            disabled={busy}
            leadingIcon={<GoogleMark size={18} />}
          >
            Continue with Google
          </Button>

          <View className="flex-row items-center justify-center gap-1.5">
            <Lock size={14} color={theme.primary} />
            <AppText variant="bodyMd" className="text-on-surface-variant">
              End-to-end encrypted vault
            </AppText>
          </View>
        </AuthCard>

        <View className="items-center gap-1">
          <Button
            variant="text"
            onPress={() => run("guest", signInAnonymously, "Guest sign-in failed. Check your connection and retry.")}
            loading={pending === "guest"}
            disabled={busy}
            leadingIcon={<UserRound size={16} color={theme.primary} />}
          >
            Try the demo as a guest
          </Button>
          <Button variant="text" size="sm" onPress={() => Linking.openURL(WEB_APP_URL)}>
            Open the web app
          </Button>
        </View>
      </View>
    </AuthShell>
  );
}
