import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2 } from "lucide-react-native";
import { feedbackSchema } from "@repo/shared/schemas";
import { useAuth } from "@/contexts/AuthContext";
import { postWebApi } from "@/lib/webApi";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { InlineAlert } from "@/components/common/InlineAlert";
import { TextField } from "@/components/common/TextField";
import { useTheme } from "@/theme/ThemeProvider";

const KINDS = ["Bug", "Feature idea", "Question", "Other"] as const;
type Kind = (typeof KINDS)[number];

const MESSAGE_LIMIT = 5000;

export default function FeedbackScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, session, isAnonymous } = useAuth();
  const [kind, setKind] = useState<Kind>("Bug");
  const fullName: unknown = user?.user_metadata?.full_name;
  const [name, setName] = useState(typeof fullName === "string" ? fullName : "");
  const [email, setEmail] = useState(isAnonymous ? "" : (user?.email ?? ""));
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const payload = { name: name.trim(), email: email.trim(), message: `[${kind}] ${message.trim()}` };
    const parsed = feedbackSchema.safeParse(payload);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      const hints: Record<string, string> = { name: "Add your name.", email: "Add an email we can reply to.", message: "Write a message first." };
      setError(hints[String(field)] ?? parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    if (!session) {
      setError("You are signed out. Sign in again to send feedback.");
      return;
    }
    setSubmitting(true);
    try {
      await postWebApi("/api/feedback", parsed.data, session.access_token);
      setSent(true);
      setMessage("");
    } catch (err) {
      setError(`Could not send your feedback: ${err instanceof Error ? err.message : String(err)}. Your message is still here.`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Feedback" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {sent ? (
            <View className="items-center gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-6">
              <View className="size-12 items-center justify-center rounded-full" style={{ backgroundColor: theme.successSubtle }}>
                <CheckCircle2 size={24} color={theme.success} />
              </View>
              <AppText variant="titleLg" accessibilityRole="header">
                Feedback sent
              </AppText>
              <AppText variant="bodyLg" className="text-center text-on-surface-variant">
                {email ? `Thanks. Replies go to ${email}.` : "Thanks for taking the time."}
              </AppText>
              <Button variant="outline" onPress={() => setSent(false)}>
                Send another
              </Button>
            </View>
          ) : (
            <>
              <AppText variant="bodyLg" className="px-1 text-on-surface-variant">
                Report a bug, ask a question or suggest a feature. Messages go straight to the developer.
              </AppText>
              {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
              <View className="gap-5 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
                <View className="gap-2">
                  <AppText variant="labelLg">What is it about?</AppText>
                  <View className="flex-row flex-wrap gap-2">
                    {KINDS.map((k) => (
                      <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />
                    ))}
                  </View>
                </View>
                <TextField label="Name" value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" />
                <TextField label="Email for replies" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@domain.com" />
                <View className="gap-1">
                  <TextField
                    label="Message"
                    value={message}
                    onChangeText={(t) => setMessage(t.slice(0, MESSAGE_LIMIT - 20))}
                    multiline
                    placeholder={kind === "Bug" ? "What did you do, what did you expect, and what happened instead?" : "Tell us what you have in mind"}
                  />
                  <AppText variant="monoSm" className="self-end text-on-surface-variant">
                    {`${message.length} / ${MESSAGE_LIMIT - 20}`}
                  </AppText>
                </View>
                <Button size="lg" className="w-full" onPress={submit} loading={submitting} disabled={submitting || !message.trim()}>
                  Send feedback
                </Button>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
