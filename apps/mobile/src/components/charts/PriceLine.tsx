import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";

const PAD = 6;
const MAX_POINTS = 90;

function sample(values: number[]): number[] {
  if (values.length <= MAX_POINTS) return values;
  const step = (values.length - 1) / (MAX_POINTS - 1);
  return Array.from({ length: MAX_POINTS }, (_, i) => values[Math.round(i * step)]!);
}

/** Stitch price line: one stroke in the trend colour, two dashed guide lines at a third and
 * two thirds of the range, and an end dot. Sized to its container width. */
export function PriceLine({ values, color, height = 150, label }: { values: number[]; color: string; height?: number; label: string }) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const points = sample(values);
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const usableW = Math.max(width - PAD * 2, 1);
  const y = (v: number) => PAD + (1 - (v - min) / span) * (height - PAD * 2);
  const x = (i: number) => PAD + (points.length > 1 ? (i / (points.length - 1)) * usableW : 0);
  const d = points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const lastIndex = points.length - 1;

  return (
    <View
      style={{ height }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityLabel={label}
    >
      {width > 0 && points.length > 1 ? (
        <Svg width={width} height={height}>
          {[1 / 3, 2 / 3].map((f) => (
            <Line key={f} x1={PAD} x2={width - PAD} y1={height * f} y2={height * f} stroke={theme.outlineVariant} strokeDasharray="4 5" />
          ))}
          <Path d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(lastIndex)} cy={y(points[lastIndex]!)} r={4.5} fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}
