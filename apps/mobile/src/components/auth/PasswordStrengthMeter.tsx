import { View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { scorePassword } from "@/lib/passwordStrength";
import { useTheme } from "@/theme/ThemeProvider";

const SEGMENTS = [0, 1, 2, 3];

/** Stitch four-segment strength meter under a new-password field. */
export function PasswordStrengthMeter({ value }: { value: string }) {
  const { theme } = useTheme();
  const { score, strength, label } = scorePassword(value);
  if (strength === "empty") return null;
  const fill = strength === "strong" ? theme.primary : theme.warning;

  return (
    <View className="gap-1" accessibilityLabel={label} accessibilityLiveRegion="polite">
      <View className="flex-row gap-1.5">
        {SEGMENTS.map((index) => (
          <View
            key={index}
            className="h-1.5 flex-1 rounded-full"
            style={{ backgroundColor: index < score ? fill : theme.surfaceContainerHigh }}
          />
        ))}
      </View>
      <AppText variant="labelSm" style={{ color: fill }}>
        {label}
      </AppText>
    </View>
  );
}
