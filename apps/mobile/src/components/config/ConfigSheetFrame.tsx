import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Trash2, X } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { useTheme } from "@/theme/ThemeProvider";

interface ConfigSheetFrameProps {
  visible: boolean;
  title: string;
  saveLabel: string;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  children: ReactNode;
}

/** Shared chrome for the account, category and budget sheets: header, scrollable body, save button. */
export function ConfigSheetFrame({ visible, title, saveLabel, saving, error, onClose, onSave, onDelete, deleteLabel, children }: ConfigSheetFrameProps) {
  const { theme } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
          <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
            {title}
          </AppText>
          {onDelete ? (
            <IconButton onPress={onDelete} accessibilityLabel={deleteLabel ?? "Delete"} icon={<Trash2 size={20} color={theme.destructive} />} />
          ) : (
            <View className="size-11" />
          )}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, gap: 18 }} style={{ maxHeight: 560 }}>
          {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
          {children}
        </ScrollView>
        <View className="border-t border-outline-variant" style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
          <Button size="lg" className="w-full" onPress={onSave} loading={saving} disabled={saving}>
            {saveLabel}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}

export function saveErrorText(what: string, err: unknown): string {
  return `Could not save this ${what}: ${err instanceof Error ? err.message : String(err)}`;
}
