import { forwardRef, useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { fontFamily } from "@/theme/tokens";
import { cn } from "@/lib/cn";

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  /** Rendered at the end of the label row (e.g. a "Forgot password?" link). */
  labelAccessory?: ReactNode;
  /** Kept for existing call sites; Stitch has one input style. */
  variant?: "outlined" | "filled";
  /** Source Code Pro with tabular digits, for amount and quantity inputs. */
  mono?: boolean;
}

function borderColorFor(error: string | undefined, focused: boolean, theme: ReturnType<typeof useTheme>["theme"]) {
  if (error) return theme.destructive;
  if (focused) return theme.primary;
  return theme.outlineVariant;
}

/**
 * Stitch input: label-lg label above a 48dp field with a 12dp radius, surface-container-low
 * fill and a 1px outline-variant border that turns emerald on focus (colour only, so the
 * layout never shifts). Password fields get a show/hide toggle automatically.
 */
export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    error,
    helperText,
    leadingIcon,
    trailingIcon,
    labelAccessory,
    mono = false,
    className,
    style,
    multiline,
    secureTextEntry,
    onFocus,
    onBlur,
    editable,
    ...props
  },
  ref
) {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isSecret = secureTextEntry === true;
  const disabled = editable === false;

  const handleFocus: NonNullable<TextInputProps["onFocus"]> = (e) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur: NonNullable<TextInputProps["onBlur"]> = (e) => {
    setFocused(false);
    onBlur?.(e);
  };

  const supportingText = error ?? helperText;

  return (
    <View className={cn("gap-2", disabled && "opacity-50")}>
      <View className="flex-row items-center justify-between gap-2">
        <AppText variant="labelLg" className={error ? "text-destructive" : "text-on-surface"}>
          {label}
        </AppText>
        {labelAccessory}
      </View>
      <View
        className={cn("flex-row items-center rounded-input px-4", multiline ? "min-h-[96px] items-start py-3" : "h-12")}
        style={{
          borderWidth: 1,
          borderColor: borderColorFor(error, focused, theme),
          backgroundColor: focused ? theme.surfaceContainerLowest : theme.surfaceContainerLow,
        }}
      >
        {leadingIcon && <View className="mr-3">{leadingIcon}</View>}
        <TextInput
          ref={ref}
          onFocus={handleFocus}
          onBlur={handleBlur}
          multiline={multiline}
          editable={editable}
          secureTextEntry={isSecret && !revealed}
          placeholderTextColor={theme.onSurfaceVariant}
          accessibilityLabel={label}
          accessibilityHint={error}
          className={cn("flex-1 text-[15px] text-foreground", className)}
          style={[
            {
              fontFamily: mono ? fontFamily.mono : fontFamily.regular,
              fontVariant: mono ? ["tabular-nums"] : undefined,
              textAlignVertical: multiline ? "top" : "center",
              paddingVertical: 0,
              margin: 0,
            },
            style,
          ]}
          {...props}
        />
        {isSecret && (
          <Pressable
            onPress={() => setRevealed((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
            className="ml-3 h-11 w-11 items-center justify-center -mr-3"
          >
            {revealed ? (
              <EyeOff size={20} color={theme.onSurfaceVariant} />
            ) : (
              <Eye size={20} color={theme.onSurfaceVariant} />
            )}
          </Pressable>
        )}
        {!isSecret && trailingIcon && <View className="ml-3">{trailingIcon}</View>}
      </View>
      {supportingText && (
        <AppText
          variant="labelMd"
          className={error ? "text-destructive" : "text-on-surface-variant"}
          accessibilityLiveRegion={error ? "polite" : undefined}
        >
          {supportingText}
        </AppText>
      )}
    </View>
  );
});
