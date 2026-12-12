import { useState, useEffect } from "react";
import { View, ScrollView, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Mail, Lock, UserCheck, WifiOff, IndianRupee } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { AppText } from "@/components/common/AppText";
import { TextField } from "@/components/common/TextField";
import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { useTheme } from "@/theme/ThemeProvider";
import { WEB_APP_URL } from "@/lib/webApi";

export default function LoginScreen() {
  const { theme } = useTheme();
  const isOnline = useNetworkStatus();
  const { user, loading: authLoading, signIn, signInAnonymously, signInWithGoogle } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [user, authLoading]);

  async function handleLogin() {
    if (!isOnline) {
      setError("You are currently offline. An active internet connection is required to sign in.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password to sign in.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error: err } = await signIn(email.trim(), password);
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not sign in. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    if (!isOnline) {
      setError("You are currently offline. An active internet connection is required to sign in.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error: err } = await signInAnonymously();
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Guest sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    if (!isOnline) {
      setError("You are currently offline. An active internet connection is required to sign in.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error: err } = await signInWithGoogle();
      if (err) setError(err.message);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open Google sign-in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: theme.background }}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 24,
          paddingVertical: 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-6">
          <View className="items-center gap-3">
            <View className="size-12 items-center justify-center rounded-2xl" style={{ backgroundColor: theme.primary }}>
              <IndianRupee size={24} color={theme.onPrimary} />
            </View>
            <View className="items-center gap-1.5">
              <AppText className="text-center text-3xl font-semibold tracking-tight text-foreground">
                Welcome to KashMap
              </AppText>
              <AppText className="text-center text-base text-muted-foreground">
                Private net-worth tracking built for calm daily review.
              </AppText>
            </View>
          </View>

          <SegmentedControl
            options={[
              { label: "Sign in", value: "signin" },
              { label: "Create account", value: "signup" },
            ]}
            value="signin"
            onChange={(val: string) => {
              if (val === "signup") router.push("/signup");
            }}
          />

          <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
            {!isOnline && (
              <View
                className="flex-row items-center gap-2 rounded-xl border p-3"
                style={{ backgroundColor: theme.warningSubtle, borderColor: theme.border }}
              >
                <WifiOff size={16} color={theme.warning} />
                <AppText className="flex-1 text-xs text-muted-foreground">
                  You are offline. Connect to the internet to sign in.
                </AppText>
              </View>
            )}

            {error && (
              <View
                className="rounded-xl border p-3"
                style={{ backgroundColor: theme.destructiveSubtle, borderColor: theme.destructive }}
              >
                <AppText className="text-xs font-medium text-destructive">{error}</AppText>
              </View>
            )}

            <TextField
              label="Email address"
              placeholder="you@domain.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              leadingIcon={<Mail size={16} color={theme.mutedForeground} />}
            />

            <View className="gap-1">
              <TextField
                label="Password"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                leadingIcon={<Lock size={16} color={theme.mutedForeground} />}
              />
              <View className="items-end">
                <Button variant="text" size="sm" onPress={() => router.push("/forgot-password")}>
                  Forgot password?
                </Button>
              </View>
            </View>

            <Button variant="primary" onPress={handleLogin} loading={loading} className="rounded-full">
              Sign in
            </Button>

            <Button variant="outline" onPress={handleGoogle} disabled={loading} className="rounded-full">
              Continue with Google
            </Button>

            <View className="flex-row items-center justify-center gap-1.5">
              <Lock size={13} color={theme.primary} />
              <AppText className="text-sm text-muted-foreground">End-to-end encrypted vault</AppText>
            </View>
          </View>

          <View className="gap-1">
            <Button
              variant="tonal"
              onPress={handleGuest}
              disabled={loading}
              leadingIcon={<UserCheck size={16} color={theme.primary} />}
            >
              Try demo as guest
            </Button>
            <Button variant="text" size="sm" onPress={() => Linking.openURL(WEB_APP_URL)}>
              Open the web app
            </Button>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
