import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { motion } from "@/theme/tokens";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

interface CashFlowBarsProps {
  data: Array<{ label: string; income: number; expense: number }>;
}

const PLOT_HEIGHT = 80;
const BAR_WIDTH = 10;
const revealEasing = Easing.bezier(motion.reveal.x1, motion.reveal.y1, motion.reveal.x2, motion.reveal.y2);

/** Stitch paired bars: emerald income, lavender expense, mono month labels with the current
 * month in bold. Bars grow from the baseline with scaleY (transform only) over 250ms. */
export function CashFlowBars({ data }: CashFlowBarsProps) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const grow = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      grow.setValue(1);
      return;
    }
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: motion.duration.chart, easing: revealEasing, useNativeDriver: true }).start();
  }, [data, grow, reducedMotion]);

  const hasData = data.some((d) => d.income > 0 || d.expense > 0);
  if (!hasData) {
    return (
      <View className="h-28 items-center justify-center rounded-nested bg-surface-container-low px-4">
        <AppText variant="bodyMd" className="text-center text-on-surface-variant">
          Bars appear here once you log income or expenses.
        </AppText>
      </View>
    );
  }

  const max = Math.max(...data.map((d) => Math.max(d.income, d.expense)), 1);
  const barHeight = (value: number) => Math.max((value / max) * PLOT_HEIGHT, value > 0 ? 2 : 0);
  const lastIndex = data.length - 1;

  return (
    <View accessibilityLabel="Income and expense for the last six months">
      <View
        className="flex-row items-end border-b pb-2 pt-2"
        style={{ height: PLOT_HEIGHT + 16, borderBottomColor: theme.outlineVariant }}
      >
        {data.map((d) => (
          <View key={d.label} className="flex-1 flex-row items-end justify-center gap-1">
            {[
              { key: "income", value: d.income, color: theme.primary },
              { key: "expense", value: d.expense, color: theme.lavenderTint },
            ].map((bar) => {
              const height = barHeight(bar.value);
              return (
                <Animated.View
                  key={bar.key}
                  style={{
                    width: BAR_WIDTH,
                    height,
                    backgroundColor: bar.color,
                    borderTopLeftRadius: 2,
                    borderTopRightRadius: 2,
                    transformOrigin: "bottom",
                    transform: [{ scaleY: grow }],
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View className="flex-row pt-2">
        {data.map((d, index) => (
          <AppText
            key={d.label}
            variant="monoSm"
            className={index === lastIndex ? "flex-1 text-center font-semibold text-on-surface" : "flex-1 text-center text-on-surface-variant"}
          >
            {d.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export function CashFlowLegend() {
  const { theme } = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      {[
        { label: "Income", color: theme.primary },
        { label: "Expense", color: theme.lavenderTint },
      ].map((item) => (
        <View key={item.label} className="flex-row items-center gap-1.5">
          <View className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
          <AppText variant="labelSm" className="text-on-surface-variant">
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}
