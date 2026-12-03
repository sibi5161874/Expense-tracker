import { View } from "react-native";
import { Sparkles } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

export interface QuickAddParseHintsProps {
  sourceText: string;
  ambiguities?: Array<{ field: string; reason: string; alternatives?: string[] }>;
  usedLLM?: boolean;
  reasoning?: string;
}

/** Mirrors web's QuickAddParseHints — shown under a sheet's header when it was opened
 * from quick-add, so the user knows what text produced the pre-fill and what the parser
 * wasn't sure about. */
export function QuickAddParseHints({ sourceText, ambiguities, usedLLM }: QuickAddParseHintsProps) {
  const { theme } = useTheme();

  return (
    <View className="flex-row flex-wrap items-center gap-1.5 px-5 pb-2">
      <View
        className="rounded-full px-2.5 py-1"
        style={{ backgroundColor: theme.surfaceContainer || theme.card }}
      >
        <AppText className="text-[11px] font-medium" style={{ color: theme.mutedForeground }}>
          Parsed from &ldquo;{sourceText}&rdquo;
        </AppText>
      </View>

      {usedLLM && (
        <View
          className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
          style={{ backgroundColor: theme.primaryContainer }}
        >
          <Sparkles size={11} color={theme.primary} />
          <AppText className="text-[11px] font-semibold" style={{ color: theme.primary }}>
            Refined by AI
          </AppText>
        </View>
      )}

      {ambiguities?.map((a) => (
        <View key={a.field} className="rounded-full border border-amber-400/60 px-2.5 py-1">
          <AppText className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            {a.field}: also saw {a.alternatives?.join(", ") ?? "another value"}
          </AppText>
        </View>
      ))}
    </View>
  );
}
