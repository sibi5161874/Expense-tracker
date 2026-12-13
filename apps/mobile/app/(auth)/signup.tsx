import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { router } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { signupSchema } from "@repo/shared/schemas/auth.schema";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { InlineAlert } from "@/components/common/InlineAlert";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { TextField } from "@/components/common/TextField";
import { AuthCard, AuthShell } from "@/components/auth/AuthShell";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { useTheme } from "@/theme/ThemeProvider";

type FieldErrors = Partial<Record<"email" | "password" | "confirmPassword", string>>;

export default function SignupScreen() {
  const { theme } = useTheme();
  const isOnline = useNetworkStatus();
  const { signUp } = useAuth();
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSignup() {
    setError(null);
    const parsed = signupSchema.safeParse({ email: email.trim(), password, confirmPassword });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password" || field === "confirmPassword") && !next[field]) {
          next[field] = issue.message;
        }
      }
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    if (!isOnline) {
      setError("You're offline. Connect to the internet to create an account.");
      return;
    }

    setLoading(true);
    try {
      const { session, error: authError } = await signUp(parsed.data.email, parsed.data.password);
      if (authError) {
        setError(authError.message);
        return;
      }
      if (session) {
        router.replace("/dashboard");
        return;
      }
      setSentTo(parsed.data.email);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not create the account. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        layout="plain"
        title="Check your email"
        subtitle={`We sent a confirmation link to ${sentTo}. Open it on this phone to activate your account.`}
        back={{ label: "Back to sign in", onPress: () => router.replace("/login") }}
      >
        <AuthCard>
          <View className="h-10 w-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primaryContainer }}>
            <MailCheck size={20} color={theme.onPrimaryContainer} />
          </View>
          <AppText variant="bodyMd" className="text-on-surface-variant">
            No email after a few minutes? Check spam, or sign up again with the correct address.
          </AppText>
          <Button variant="outline" onPress={() => setSentTo(null)}>
            Use a different email
          </Button>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Track net worth, holdings, cash flow and loans in one place." showTerms>
      <View className="gap-6">
        <SegmentedControl
          options={[
            { label: "Sign in", value: "signin" },
            { label: "Create account", value: "signup" },
          ]}
          value="signup"
          onChange={(value) => {
            if (value === "signin") router.replace("/login");
          }}
        />

        <AuthCard>
          {!isOnline && <InlineAlert tone="offline">You're offline. Connect to the internet to create an account.</InlineAlert>}
          {error && <InlineAlert tone="error">{error}</InlineAlert>}

          <TextField
            label="Email address"
            placeholder="you@domain.com"
            value={email}
            onChangeText={setEmail}
            error={fieldErrors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <View className="gap-2">
            <TextField
              ref={passwordRef}
              label="Password"
              placeholder="At least 8 characters"
              value={password}
              onChangeText={setPassword}
              error={fieldErrors.password}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <PasswordStrengthMeter value={password} />
          </View>

          <TextField
            ref={confirmRef}
            label="Confirm password"
            placeholder="Repeat the password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            error={fieldErrors.confirmPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleSignup}
          />

          <Button onPress={handleSignup} loading={loading}>
            Create account
          </Button>
        </AuthCard>
      </View>
    </AuthShell>
  );
}
