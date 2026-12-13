import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, G, Path } from "react-native-svg";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";
import { usePrefersReducedMotion } from "@/theme/usePrefersReducedMotion";

const CYCLE_MS = 1150;
const STAGE = 164;
const STATUS_LINES = ["Counting your balances…", "Syncing your accounts…", "Calculating net worth…"];
const STATUS_INTERVAL_MS = 2400;

/** Stitch's cubic-bezier(0.25, 0.8, 0.35, 1) for the flipping notes. */
const flipEasing = Easing.bezier(0.25, 0.8, 0.35, 1);

interface LoaderPalette {
  outline: string;
  skin: string;
  cuff: string;
  backdrop: string;
  backdropOpacity: number;
  noteInk: string;
}

function usePalette(): LoaderPalette {
  const { theme } = useTheme();
  const dark = theme.mode === "dark";
  return {
    outline: dark ? "#E5E5E5" : "#1C1917",
    skin: dark ? "#E6B8A2" : "#FDE2D2",
    cuff: dark ? "#262626" : "#E2E8F0",
    backdrop: theme.success,
    backdropOpacity: dark ? 0.14 : 0.1,
    noteInk: "#15803D",
  };
}

/**
 * One SVG layer per animated group, stacked over the same 164 grid, so each can carry its own
 * native-driver transform with the Stitch transform-origin (RN 0.74+ `transformOrigin`).
 */
function Layer({ style, children }: { style?: Animated.WithAnimatedValue<ViewStyle>; children: React.ReactNode }) {
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: STAGE, height: STAGE }, style]}>
      <Svg width={STAGE} height={STAGE} viewBox="0 0 164 164" fill="none">
        {children}
      </Svg>
    </Animated.View>
  );
}

/** billFlipA / billFlipB keyframes: lift, arc right, fade at 75%, snap back at 76%. */
function billFlipStyle(progress: Animated.Value, scale: number) {
  const input = [0, 0.25, 0.55, 0.75, 0.76, 1];
  return {
    transformOrigin: "54px 86px",
    opacity: progress.interpolate({ inputRange: input, outputRange: [1, 1, 0.9, 0, 0, 1] }),
    transform: [
      { translateX: progress.interpolate({ inputRange: input, outputRange: [0, 6, 14, 18, -2, 0].map((v) => v * scale) }) },
      { translateY: progress.interpolate({ inputRange: input, outputRange: [0, -6, 4, 12, 2, 0].map((v) => v * scale) }) },
      {
        rotate: progress.interpolate({
          inputRange: input,
          outputRange: ["0deg", `${5 * scale}deg`, `${13 * scale}deg`, `${18 * scale}deg`, "-2deg", "0deg"],
        }),
      },
    ],
  };
}

function CountingCashArt({ animate }: { animate: boolean }) {
  const p = usePalette();
  const flipA = useRef(new Animated.Value(0)).current;
  const flipB = useRef(new Animated.Value(0)).current;
  const hands = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate) return;
    const run = (value: Animated.Value, easing: (t: number) => number, delay = 0) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, { toValue: 1, duration: CYCLE_MS, easing, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const loops = [run(flipA, flipEasing), run(flipB, flipEasing, CYCLE_MS / 2), run(hands, Easing.inOut(Easing.ease))];
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [animate, flipA, flipB, hands]);

  const quarter = [0, 0.25, 0.5, 0.75, 1];
  const rightHand = {
    transformOrigin: "112px 92px",
    transform: [
      { translateX: hands.interpolate({ inputRange: quarter, outputRange: [0, -3, 3, 1, 0] }) },
      { translateY: hands.interpolate({ inputRange: quarter, outputRange: [0, -3, 2, 1, 0] }) },
      { rotate: hands.interpolate({ inputRange: quarter, outputRange: ["0deg", "-3deg", "2.5deg", "0.5deg", "0deg"] }) },
    ],
  };
  const leftHand = {
    transformOrigin: "48px 118px",
    transform: [
      { translateY: hands.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1.5, 0] }) },
      { rotate: hands.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0deg", "-0.8deg", "0deg"] }) },
    ],
  };

  const stroke = { stroke: p.outline, strokeWidth: 2.2, strokeLinejoin: "round" as const };

  return (
    <View style={{ width: STAGE, height: STAGE }} importantForAccessibility="no-hide-descendants">
      <Layer>
        <Circle cx="82" cy="82" r="74" fill={p.backdrop} fillOpacity={p.backdropOpacity} />
      </Layer>
      <Layer style={animate ? leftHand : undefined}>
        <Path d="M40 104L32 48C31.7 45.8 33.4 44 35.6 44.3L68 49C70 49.3 71.4 51 71.1 53L65 104H40Z" fill="#4ADE80" {...stroke} />
        <Path d="M45 104L41 44C40.9 41.8 42.7 40.1 44.9 40.5L77 46C79 46.3 80.3 48.1 80 50.1L72 104H45Z" fill="#86EFAC" {...stroke} />
        <Path d="M51 104L50 41C50 38.8 51.9 37.2 54.1 37.7L85 45C87 45.5 88.2 47.4 87.7 49.4L78 104H51Z" fill="#BBF7D0" {...stroke} />
        <Path d="M55 46L81 52" stroke={p.noteInk} strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
      </Layer>
      <Layer style={animate ? billFlipStyle(flipA, 1) : undefined}>
        <Path d="M54 106C56 80 62 58 68 48C69.2 46 71.6 45 73.8 45.7L102 54.5C104.2 55.2 105.3 57.6 104.4 59.8C99 73 94 90 91 108L54 106Z" fill="#86EFAC" {...stroke} />
        <Path d="M72 54L96 61.5" stroke={p.noteInk} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        <Circle cx="80" cy="72" r="6" fill={p.noteInk} fillOpacity="0.18" stroke={p.noteInk} strokeWidth="1.4" />
        <Path d="M78 70H82M78 72H82M79.8 72L81.8 74.5" stroke={p.noteInk} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </Layer>
      <Layer style={animate ? billFlipStyle(flipB, 0.88) : undefined}>
        <Path d="M56 108C59 84 65 65 72 56C73.4 54.2 75.8 53.5 77.9 54.4L104 65.5C106.1 66.4 107 68.9 105.9 71C100 83 95 96 91 110L56 108Z" fill="#BBF7D0" {...stroke} />
        <Path d="M76 62L98 71.5" stroke={p.noteInk} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </Layer>
      <Layer style={animate ? leftHand : undefined}>
        <Path d="M27 120C23 108 24 94 31 86C35 81.5 40 80 43 82C46 84 48 92 53 93C59 94 64 90 70 91C75 92 78 96 76 100C74 104 68 105 66 108C64 111 66 119 64 126L27 120Z" fill={p.skin} {...stroke} />
        <Path d="M18 154L24 120C24.5 117.5 26.8 115.8 29.4 116.1L64 120.5C66.6 120.8 68.4 123.1 68 125.7L63 156" fill={p.cuff} {...stroke} strokeLinecap="round" />
      </Layer>
      <Layer style={animate ? rightHand : undefined}>
        <G>
          <Path d="M90 52C95 43 106 39 115 44C122 48 126 55 127 63" fill={p.skin} {...stroke} strokeLinecap="round" />
          <Path d="M90 55C93 48 103 45 112 49C122 53.5 129 63 133 77L137 92L107 107L101 93C98 85 92 80 86 76C82 73.5 81 69 84 66C87 63 92 65 96 68C100 71 105 71 107 67C109 63 104 59 98 58C94 57 89 57 90 55Z" fill={p.skin} {...stroke} />
          <Path d="M97 50C104 51 110 54 115 58" stroke={p.outline} strokeWidth="2" strokeLinecap="round" />
          <Path d="M123 150L103 109C101.8 106.6 102.9 103.7 105.4 102.6L134 90.2C136.5 89.1 139.4 90.2 140.5 92.7L158 131" fill={p.cuff} {...stroke} strokeLinecap="round" />
        </G>
      </Layer>
    </View>
  );
}

function ProgressSweep({ animate }: { animate: boolean }) {
  const { theme } = useTheme();
  const sweep = useRef(new Animated.Value(0)).current;
  const TRACK = 176;
  const BAR = 80;

  useEffect(() => {
    if (!animate) return;
    const loop = Animated.loop(
      Animated.timing(sweep, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [animate, sweep]);

  return (
    <View className="mt-6 overflow-hidden rounded-full" style={{ width: TRACK, height: 4, backgroundColor: theme.surfaceContainerHigh }}>
      <Animated.View
        style={{
          width: BAR,
          height: 4,
          borderRadius: 2,
          backgroundColor: theme.primary,
          transform: [{ translateX: animate ? sweep.interpolate({ inputRange: [0, 1], outputRange: [-BAR, BAR * 2.2] }) : (TRACK - BAR) / 2 }],
        }}
      />
    </View>
  );
}

/**
 * Stitch "counting cash" full-screen loader for app start and first sync: two hands
 * counting emerald notes, rotating status copy, and a sweeping hairline progress track.
 * No balance figure is shown because nothing is known about it yet.
 */
export function GlobalLoader({ message }: { message?: string }) {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    if (message || reducedMotion) return;
    const timer = setInterval(() => setLineIndex((index) => (index + 1) % STATUS_LINES.length), STATUS_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [message, reducedMotion]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }}>
      <View
        className="flex-1 items-center justify-center px-4 pb-16"
        accessibilityRole="progressbar"
        accessibilityLabel={message ?? STATUS_LINES[lineIndex]}
        accessibilityLiveRegion="polite"
      >
        <CountingCashArt animate={!reducedMotion} />
        <AppText variant="titleLg" className="mt-6 text-center">
          {message ?? STATUS_LINES[lineIndex]}
        </AppText>
        <AppText variant="bodyMd" className="mt-1.5 max-w-[260px] text-center text-on-surface-variant">
          Syncing accounts, holdings and net worth
        </AppText>
        <ProgressSweep animate={!reducedMotion} />
      </View>
    </SafeAreaView>
  );
}
