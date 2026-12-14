import { useState } from "react";
import { ScrollView, View } from "react-native";
import { X } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { TextField } from "@/components/common/TextField";
import { useTheme } from "@/theme/ThemeProvider";

interface DeleteAccountSheetProps {
  visible: boolean;
  email: string;
  deleting: boolean;
  onClose: () => void;
  onConfirm: (confirmEmail: string) => Promise<void>;
}

/** Typing the account email is the confirmation; the server checks it again. */
export function DeleteAccountSheet({ visible, email, deleting, onClose, onConfirm }: DeleteAccountSheetProps) {
  const { theme } = useTheme();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase() && email.length > 0;

  async function handleDelete() {
    setError(null);
    try {
      await onConfirm(typed.trim());
    } catch (err) {
      setError(`Could not delete your account: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Delete account">
      <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
        <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
        <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
          Delete account
        </AppText>
        <View className="size-11" />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ padding: 20, gap: 16 }}
      >
        <AppText variant="bodyLg">
          This permanently deletes your account and every transaction, holding, asset, goal and cashbook entry. Export a JSON backup first if you
          want a copy. This cannot be undone.
        </AppText>
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
        <TextField
          label={`Type ${email} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder={email}
        />
        <Button variant="destructive" size="lg" className="w-full" onPress={handleDelete} disabled={!matches || deleting} loading={deleting}>
          Delete my account
        </Button>
      </ScrollView>
    </BottomSheet>
  );
}
