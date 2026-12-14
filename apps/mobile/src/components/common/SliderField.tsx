import { useEffect, useRef, useState } from "react";
import { PanResponder, TextInput, View, type LayoutChangeEvent } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

interface SliderFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  /** Formats the value for the chip and screen readers, e.g. "₹15,000" or "12.0%". */
  format: (value: number) => string;
}

const THUMB = 24;
const TRACK = 6;

/** Snaps to the step grid and the [min, max] range, avoiding float dust like 12.500000001. */
export function snapToStep(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const snapped = Math.round((clamped - min) / step) * step + min;
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(Math.min(max, snapped).toFixed(decimals));
}

/** Stitch slider: label with an editable value chip, emerald fill and a 24dp thumb. The thumb
 * moves by translateX only. Values typed into the chip may go past the slider range. */
export function SliderField({ label, value, onChange, min, max, step, format }: SliderFieldProps) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const widthRef = useRef(0);
  const startRef = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;

  const fraction = max > min ? (Math.min(max, Math.max(min, value)) - min) / (max - min) : 0;
  const usable = Math.max(0, width - THUMB);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const track = Math.max(1, widthRef.current - THUMB);
        const x = event.nativeEvent.locationX - THUMB / 2;
        startRef.current = x;
        onChange(snapToStep(min + (x / track) * (max - min), min, max, step));
      },
      onPanResponderMove: (_event, gesture) => {
        const track = Math.max(1, widthRef.current - THUMB);
        const x = startRef.current + gesture.dx;
        onChange(snapToStep(min + (x / track) * (max - min), min, max, step));
      },
    })
  ).current;

  useEffect(() => {
    setDraft(null);
  }, [value]);

  function onLayout(event: LayoutChangeEvent) {
    widthRef.current = event.nativeEvent.layout.width;
    setWidth(event.nativeEvent.layout.width);
  }

  function commitDraft() {
    if (draft === null) return;
    const parsed = Number(draft.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(parsed) && draft.trim() !== "") onChange(Math.max(min, parsed));
    setDraft(null);
  }

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="bodyLg" className="flex-1">
          {label}
        </AppText>
        <TextInput
          value={draft ?? format(value)}
          onFocus={() => setDraft(String(value))}
          onChangeText={setDraft}
          onBlur={commitDraft}
          onSubmitEditing={commitDraft}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          accessibilityLabel={`${label}, type an exact value`}
          className="rounded-full bg-surface-container px-4 py-2 text-right font-mono text-base text-foreground"
          style={{ width: 148, minHeight: 44, fontVariant: ["tabular-nums"] }}
        />
      </View>
      <View
        onLayout={onLayout}
        {...responder.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) => {
          const delta = event.nativeEvent.actionName === "increment" ? step : -step;
          onChange(snapToStep(valueRef.current + delta, min, max, step));
        }}
        style={{ height: 44, justifyContent: "center" }}
      >
        <View style={{ height: TRACK, borderRadius: TRACK / 2, marginHorizontal: THUMB / 2, backgroundColor: theme.surfaceContainerHigh, overflow: "hidden" }}>
          <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: usable, backgroundColor: theme.primary, transform: [{ translateX: -usable * (1 - fraction) }] }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: theme.primary,
            borderWidth: 3,
            borderColor: theme.surfaceContainerLowest,
            transform: [{ translateX: usable * fraction }],
          }}
        />
      </View>
    </View>
  );
}
