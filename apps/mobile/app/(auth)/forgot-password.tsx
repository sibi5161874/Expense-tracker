import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { forgotPasswordSchema } from "@repo/shared/schemas/auth.schema";
import { useAuth } from "@/contexts/AuthContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { InlineAlert } from "@/components/common/InlineAlert";
import { TextField } from "@/components/common/TextField";
import { AuthCard, AuthShell } from "@/components/auth/AuthShell";
import { useTheme } from "@/theme/ThemeProvider";

export default function ForgotPasswordScreen() {
  const { theme } = useTheme();
  const isOnline = useNetworkStatus();
  const { resetPasswordForEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  function backToLogin() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/login");
  }

  async function handleReset() {
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    setFieldError(undefined);
    if (!isOnline) {
      setError("You're offline. Connect to the internet to send the reset link.");
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await resetPasswordForEmail(parsed.data.email);
      if (authError) {
        setError(authError.message);
        return;
      }
      setSentTo(parsed.data.email);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not send the reset link. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        layout="plain"
        title="Check your inbox"
        subtitle={`We sent a reset link to ${sentTo}. Open it on this phone to set a new password.`}
        back={{ label: "Back to login", onPress: backToLogin }}
      >
        <AuthCard>
          <View className="h-10 w-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.primaryContainer }}>
            <MailCheck size={20} color={theme.onPrimaryContainer} />
          </View>
          <AppText variant="bodyMd" className="text-on-surface-variant">
            The link expires after one hour. Nothing arrived? Check spam or send another.
          </AppText>
          <Button variant="outline" onPress={() => setSentTo(null)}>
            Send another link
          </Button>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      layout="plain"
      title="Reset your password"
      subtitle="Enter the email on your KashMap account and we'll send a link to set a new password."
      back={{ label: "Back to login", onPress: backToLogin }}
    >
      <AuthCard>
        {!isOnline && <InlineAlert tone="offline">You're offline. Connect to the internet to send the reset link.</InlineAlert>}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <TextField
          label="Email address"
          placeholder="you@domain.com"
          value={email}
          onChangeText={setEmail}
          error={fieldError}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={handleReset}
        />
        <Button onPress={handleReset} loading={loading}>
          Send reset link
        </Button>
      </AuthCard>
    </AuthShell>
  );
}
