import { useState } from "react";
import { View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Mail, Lock, CheckCircle2, WifiOff, IndianRupee } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { AppText } from "@/components/common/AppText";
import { TextField } from "@/components/common/TextField";
import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { useTheme } from "@/theme/ThemeProvider";

export default function SignupScreen() {
  const { theme } = useTheme();
  const isOnline = useNetworkStatus();
  const { signUp } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSignup() {
    setError(null);
    if (!isOnline) {
      setError("You are currently offline. An active internet connection is required to create an account.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Please fill out all fields.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const { session, error: err } = await signUp(email.trim(), password);
      if (err) {
        setError(err.message);
        return;
      }
      if (session) {
        router.replace("/dashboard");
      } else {
        setDone(true);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: theme.background }}
        edges={["top", "bottom"]}
      >
        <View className="flex-1 items-center justify-center p-8 gap-4">
          <View
            className="size-16 items-center justify-center rounded-3xl"
            style={{ backgroundColor: theme.successSubtle || "#dcfce7" }}
          >
            <CheckCircle2 size={36} color={theme.success} />
          </View>
          <AppText className="text-2xl font-semibold text-foreground">
            Check your email
          </AppText>
          <AppText className="text-sm text-center text-muted-foreground leading-5">
            A confirmation link was sent to {email}. Follow the instructions to activate your KashMap account.
          </AppText>
          <Button
            variant="primary"
            onPress={() => router.replace("/login")}
            className="mt-4"
          >
            Back to sign in
          </Button>
        </View>
      </SafeAreaView>
    );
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
                Create your account
              </AppText>
              <AppText className="text-center text-base text-muted-foreground">
                Track net worth, stocks, cash flow and debts in one place.
              </AppText>
            </View>
          </View>

          <SegmentedControl
            options={[
              { label: "Sign in", value: "signin" },
              { label: "Create account", value: "signup" },
            ]}
            value="signup"
            onChange={(val: string) => {
              if (val === "signin") router.replace("/login");
            }}
          />

          {/* Form Card */}
          <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
            {!isOnline && (
              <View
                className="flex-row items-center gap-2 rounded-xl border p-3"
                style={{
                  backgroundColor: theme.warningSubtle,
                  borderColor: theme.border,
                }}
              >
                <WifiOff size={16} color={theme.warning || "#f59e0b"} />
                <AppText className="flex-1 text-xs text-muted-foreground">
                  You are offline. Connect to the internet to create an account.
                </AppText>
              </View>
            )}

            {error && (
              <View
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: theme.destructiveSubtle || "#fee2e2",
                  borderColor: theme.destructive,
                }}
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

            <TextField
              label="Password (min. 6 characters)"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              leadingIcon={<Lock size={16} color={theme.mutedForeground} />}
            />

            <TextField
              label="Confirm password"
              placeholder="••••••••"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              leadingIcon={<Lock size={16} color={theme.mutedForeground} />}
            />

            <Button
              variant="primary"
              onPress={handleSignup}
              loading={loading}
              className="rounded-full"
            >
              Create account
            </Button>
          </View>

          {/* Sign In Redirect */}
          <View className="flex-row items-center justify-center gap-1.5">
            <AppText className="text-xs text-muted-foreground">
              Already have an account?
            </AppText>
            <Button
              variant="text"
              size="sm"
              onPress={() => router.replace("/login")}
            >
              Sign In
            </Button>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
