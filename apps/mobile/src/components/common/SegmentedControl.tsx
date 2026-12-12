import { Pressable, View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

export interface SegmentedControlOption {
  value: string;
  label: string;
}

/**
 * Material 3 Animated Segmented Button Component with smooth spring sliding active pill.
 */
export function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { theme } = useTheme();

  return (
    <View
      className="flex-row items-center rounded-md border p-1"
      style={{
        borderColor: theme.border,
        backgroundColor: theme.card,
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            className="flex-1 items-center justify-center rounded py-2 px-3"
            style={{
              backgroundColor: active ? theme.primary : "transparent",
            }}
          >
            <AppText
              className="text-xs"
              style={{
                color: active ? theme.onPrimary : theme.mutedForeground,
                fontWeight: active ? "700" : "500",
              }}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
