import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { router } from "expo-router";
import { resetPasswordSchema } from "@repo/shared/schemas/auth.schema";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { Button } from "@/components/common/Button";
import { InlineAlert } from "@/components/common/InlineAlert";
import { TextField } from "@/components/common/TextField";
import { AuthCard, AuthShell } from "@/components/auth/AuthShell";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";

type FieldErrors = Partial<Record<"password" | "confirmPassword", string>>;

/**
 * Opened from the password-recovery email (moneymanager://auth/callback?type=recovery).
 * Lives outside the (auth) group because the recovery link signs the user in, and that
 * group redirects signed-in users to the dashboard.
 */
export default function ResetPasswordScreen() {
  const isOnline = useNetworkStatus();
  const { user, updatePassword, signOut } = useAuth();
  const confirmRef = useRef<TextInput>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleUpdate() {
    setError(null);
    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "password" || field === "confirmPassword") && !next[field]) next[field] = issue.message;
      }
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    if (!isOnline) {
      setError("You're offline. Connect to the internet to save the new password.");
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await updatePassword(parsed.data.password);
      if (authError) {
        setError(authError.message);
        return;
      }
      setSaved(true);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not update the password. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  async function leave() {
    if (!saved) await signOut();
    router.replace(saved ? "/dashboard" : "/login");
  }

  if (!user) {
    return (
      <AuthShell
        layout="plain"
        title="This reset link has expired"
        subtitle="Reset links work once and expire after an hour. Request a new one from the login screen."
        back={{ label: "Back to login", onPress: () => router.replace("/login") }}
      >
        <Button onPress={() => router.replace("/forgot-password")}>Request a new link</Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      layout="plain"
      title={saved ? "Password updated" : "Set new password"}
      subtitle={
        saved
          ? "Use the new password next time you sign in on any device."
          : "Choose a strong password of at least 8 characters for your KashMap account."
      }
      back={{ label: saved ? "Continue to dashboard" : "Back to login", onPress: leave }}
    >
      {saved ? (
        <Button onPress={() => router.replace("/dashboard")}>Go to dashboard</Button>
      ) : (
        <AuthCard>
          {!isOnline && <InlineAlert tone="offline">You're offline. Connect to the internet to save the new password.</InlineAlert>}
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          <View className="gap-2">
            <TextField
              label="New password"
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
            placeholder="Repeat the new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            error={fieldErrors.confirmPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleUpdate}
          />
          <Button onPress={handleUpdate} loading={loading}>
            Update password
          </Button>
        </AuthCard>
      )}
    </AuthShell>
  );
}
