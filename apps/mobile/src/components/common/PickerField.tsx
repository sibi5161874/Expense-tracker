import { useState } from "react";
import { FlatList, Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, X } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { InstitutionLogo } from "@/components/shared/InstitutionLogo";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";
import { cn } from "@/lib/cn";

export interface PickerOption {
  label: string;
  value: string;
  domain?: string;
}

interface PickerFieldProps {
  label: string;
  value: string | null | undefined;
  options: PickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
}

/**
 * High-end mobile picker with bottom sheet presentation, grab handle, institution logos,
 * and clear selection feedback.
 */
function triggerBorder(theme: ResolvedTheme, state: { error: boolean; open: boolean }): string {
  if (state.error) return theme.destructive;
  if (state.open) return theme.primary;
  return theme.outlineVariant;
}

export function PickerField({
  label,
  value,
  options,
  onChange,
  placeholder = "Select...",
  error,
}: PickerFieldProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View className="gap-2">
      <AppText variant="labelLg" className={error ? "text-destructive" : "text-on-surface"}>
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder ?? "not chosen"}`}
        className="h-12 flex-row items-center justify-between rounded-input border px-4"
        style={{ borderColor: triggerBorder(theme, { error: !!error, open }), backgroundColor: theme.surfaceContainerLow }}
      >
        <View className="flex-1 flex-row items-center gap-2.5">
          {selected?.domain && <InstitutionLogo domain={selected.domain} size={18} />}
          <AppText
            variant="bodyLg"
            className={selected ? "text-on-surface" : "text-on-surface-variant"}
            numberOfLines={1}
          >
            {selected?.label ?? placeholder}
          </AppText>
        </View>
        <ChevronDown size={18} color={theme.onSurfaceVariant} />
      </Pressable>
      {error ? (
        <AppText variant="labelMd" className="text-destructive">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable
          className="flex-1 justify-end bg-black/60"
          onPress={() => setOpen(false)}
        >
          <Pressable
            className="rounded-t-[32px] border-t px-4 pt-4"
            style={{
              maxHeight: windowHeight - insets.top - 16,
              paddingBottom: Math.max(insets.bottom, 16),
              backgroundColor: theme.surfaceContainerHigh || theme.card,
              borderTopColor: theme.outlineVariant ? `${theme.outlineVariant}44` : theme.border,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Grab handle */}
            <View
              className="mb-3 h-1.5 w-12 self-center rounded-full"
              style={{ backgroundColor: theme.outlineVariant ? `${theme.outlineVariant}66` : theme.border }}
            />

            {/* Sheet header */}
            <View className="mb-3 flex-row items-center justify-between px-2 pb-2">
              <AppText className="text-base font-semibold text-foreground">{label}</AppText>
              <Pressable
                onPress={() => setOpen(false)}
                hitSlop={12}
                className="rounded-full bg-muted/60 p-1.5 active:bg-muted"
              >
                <X size={16} color={theme.foreground} />
              </Pressable>
            </View>

            <FlatList
              data={options}
              keyExtractor={(item) => item.value}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              overScrollMode="never"
              contentContainerStyle={{ paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    className="mb-1 flex-row items-center justify-between rounded-xl px-4 py-3.5"
                    style={{
                      backgroundColor: isSelected
                        ? `${theme.primary}1A`
                        : "transparent",
                      borderWidth: isSelected ? 1 : 0,
                      borderColor: isSelected ? `${theme.primary}4D` : "transparent",
                    }}
                  >
                    <View className="flex-1 flex-row items-center gap-3">
                      {item.domain && <InstitutionLogo domain={item.domain} size={20} />}
                      <AppText
                        className={cn(
                          "text-sm",
                          isSelected ? "font-semibold" : ""
                        )}
                        style={{
                          color: isSelected ? theme.primary : theme.foreground,
                        }}
                      >
                        {item.label}
                      </AppText>
                    </View>
                    {isSelected && <Check size={18} color={theme.primary} />}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

