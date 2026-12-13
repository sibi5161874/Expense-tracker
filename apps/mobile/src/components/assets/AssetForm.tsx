import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useForm, Controller, type DefaultValues, type FieldValues, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Trash2, X } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { PickerField } from "@/components/common/PickerField";
import { Switch } from "@/components/common/Switch";
import { TextField } from "@/components/common/TextField";
import { useTheme } from "@/theme/ThemeProvider";

export interface AssetFieldConfig<T extends FieldValues> {
  name: Path<T>;
  label: string;
  type: "text" | "number" | "date" | "boolean" | "enum";
  options?: readonly string[];
  optional?: boolean;
  keyboardType?: "default" | "decimal-pad";
}

interface AssetFormProps<S extends z.ZodType<FieldValues>> {
  visible: boolean;
  /** Lower-case noun, e.g. "fixed deposit": titles read "Add fixed deposit" / "Edit fixed deposit". */
  noun: string;
  editing: boolean;
  schema: S;
  fields: readonly AssetFieldConfig<z.infer<S>>[];
  defaultValues: DefaultValues<z.infer<S>>;
  onClose: () => void;
  onSubmit: (data: z.infer<S>) => Promise<unknown>;
  onDelete?: () => void;
}

/** Keeps the raw text while typing so "7." and "0.0" survive until the next digit; the
 * form value is the parsed number, or undefined when the field is blank. */
function NumberInput({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: unknown;
  onChange: (next: number | undefined) => void;
  error?: string;
}) {
  const [text, setText] = useState(typeof value === "number" ? String(value) : "");
  return (
    <TextField
      label={label}
      mono
      keyboardType="decimal-pad"
      value={text}
      placeholder="0"
      error={error}
      onChangeText={(next) => {
        const cleaned = next.replace(/[^0-9.]/g, "");
        setText(cleaned);
        const parsed = Number.parseFloat(cleaned);
        onChange(Number.isFinite(parsed) ? parsed : undefined);
      }}
    />
  );
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One config-driven sheet for all 14 asset classes: each class's Zod schema (shared with
 * web) drives validation, and its field config drives which inputs render. `T` is derived
 * from the schema so schema, fields, defaults and onSubmit cannot drift apart.
 */
export function AssetForm<S extends z.ZodType<FieldValues>>({
  visible,
  noun,
  editing,
  schema,
  fields,
  defaultValues,
  onClose,
  onSubmit,
  onDelete,
}: AssetFormProps<S>) {
  type T = z.infer<S>;
  const { theme } = useTheme();
  const [saveError, setSaveError] = useState<string | null>(null);
  // zodResolver's overloads want a concrete schema type, not the generic `S`; every concrete
  // instantiation satisfies them, so this cast only bridges the generic boundary.
  const form = useForm<T>({ resolver: zodResolver(schema as never) as never, defaultValues });
  const title = `${editing ? "Edit" : "Add"} ${noun}`;

  async function handleSubmit(data: T) {
    setSaveError(null);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setSaveError(`Could not save this ${noun}: ${reason}`);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
          <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
            {capitalise(title)}
          </AppText>
          {editing && onDelete ? (
            <IconButton onPress={onDelete} accessibilityLabel={`Delete this ${noun}`} icon={<Trash2 size={20} color={theme.destructive} />} />
          ) : (
            <View className="size-11" />
          )}
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, gap: 16 }}
          style={{ maxHeight: 560 }}
        >
          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
          {fields.map((fieldConfig) => (
            <Controller
              key={fieldConfig.name}
              control={form.control}
              name={fieldConfig.name}
              render={({ field, fieldState }) => {
                const label = fieldConfig.optional ? `${fieldConfig.label} (optional)` : fieldConfig.label;
                switch (fieldConfig.type) {
                  case "boolean":
                    return (
                      <View className="min-h-[56px] flex-row items-center justify-between rounded-nested border border-outline-variant px-4">
                        <AppText variant="labelLg">{label}</AppText>
                        <Switch value={!!field.value} onValueChange={field.onChange} />
                      </View>
                    );
                  case "enum":
                    return (
                      <PickerField
                        label={label}
                        value={field.value ?? undefined}
                        options={(fieldConfig.options ?? []).map((o) => ({ label: o, value: o }))}
                        onChange={field.onChange}
                        error={fieldState.error?.message}
                      />
                    );
                  case "number":
                    return <NumberInput label={label} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />;
                  case "date":
                    return (
                      <TextField
                        label={label}
                        mono
                        value={field.value ?? ""}
                        onChangeText={field.onChange}
                        placeholder="YYYY-MM-DD"
                        autoCapitalize="none"
                        error={fieldState.error?.message}
                      />
                    );
                  default:
                    return (
                      <TextField label={label} value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
                    );
                }
              }}
            />
          ))}
        </ScrollView>

        <View className="border-t border-outline-variant px-5 pb-2 pt-4">
          <Button
            size="lg"
            className="w-full"
            onPress={form.handleSubmit(handleSubmit)}
            loading={form.formState.isSubmitting}
            disabled={form.formState.isSubmitting}
          >
            {editing ? "Save changes" : capitalise(`Save ${noun}`)}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}
