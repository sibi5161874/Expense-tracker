import { useRef, useState, type ReactNode } from "react";
import {
  View,
  FlatList,
  Dimensions,
  Animated,
  Pressable,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  type TextStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ArrowRight, Check, Plus, EyeOff, WifiOff, Coffee } from "lucide-react-native";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_MARGIN = 16;

interface SlideCopy {
  id: string;
  title: string;
  description: string;
}

const SLIDES: SlideCopy[] = [
  {
    id: "net-worth",
    title: "Every rupee, one calm view",
    description:
      "Track bank accounts, mutual funds, EPF, FDs, gold, and liabilities across 13 Indian asset classes.",
  },
  {
    id: "xirr",
    title: "True portfolio and XIRR",
    description:
      "Measure real annualized returns across SIPs, stocks, and deposits with exact tabular-nums clarity.",
  },
  {
    id: "privacy",
    title: "Privacy-first and offline-ready",
    description:
      "Mask all ₹ balances in one tap with Incognito mode. Your ledger stays fast even without signal.",
  },
  {
    id: "quick-add",
    title: "Log expenses in seconds",
    description:
      "Tap Quick-Add anywhere to record UPI spends, income, or transfers with smart category chips.",
  },
];

const TABULAR: Pick<TextStyle, "fontVariant"> = { fontVariant: ["tabular-nums"] };
const SAMPLE_MONTHS = [
  { label: "Jul", height: 36 },
  { label: "Aug", height: 52 },
  { label: "Sep", height: 44 },
  { label: "Oct", height: 68 },
  { label: "Nov", height: 60 },
  { label: "Dec", height: 84 },
];

function PreviewCard({ children, theme }: { children: ReactNode; theme: ResolvedTheme }) {
  return (
    <View
      style={{
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.card,
        padding: 20,
        gap: 16,
      }}
    >
      {children}
    </View>
  );
}

function Pill({ label, theme, icon }: { label: string; theme: ResolvedTheme; icon?: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 9999,
        backgroundColor: theme.primaryContainer,
      }}
    >
      {icon}
      <AppText style={{ fontSize: 12, fontWeight: "500", color: theme.onPrimaryContainer, ...TABULAR }}>
        {label}
      </AppText>
    </View>
  );
}

function NetWorthSlide({ theme }: { theme: ResolvedTheme }) {
  const tiles = [
    { label: "Mutual funds", value: "₹22.40L" },
    { label: "EPF & PPF", value: "₹14.10L" },
    { label: "FDs & Gold", value: "₹12.22L" },
  ];
  return (
    <PreviewCard theme={theme}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText style={{ fontSize: 13, fontWeight: "500", color: theme.mutedForeground }}>Total net worth</AppText>
        <Pill label="13 asset classes" theme={theme} />
      </View>
      <AppText style={{ fontSize: 32, lineHeight: 38, fontWeight: "600", letterSpacing: -0.5, color: theme.foreground, ...TABULAR }}>
        ₹48,72,450
      </AppText>
      <View style={{ height: 1, backgroundColor: theme.border }} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {tiles.map((tile) => (
          <View
            key={tile.label}
            style={{ flex: 1, gap: 4, borderRadius: 16, padding: 12, backgroundColor: theme.surfaceContainer }}
          >
            <AppText style={{ fontSize: 11, fontWeight: "500", color: theme.mutedForeground }} numberOfLines={1}>
              {tile.label}
            </AppText>
            <AppText style={{ fontSize: 13, fontWeight: "600", color: theme.foreground, ...TABULAR }}>
              {tile.value}
            </AppText>
          </View>
        ))}
      </View>
    </PreviewCard>
  );
}

function XirrSlide({ theme }: { theme: ResolvedTheme }) {
  return (
    <PreviewCard theme={theme}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText style={{ fontSize: 13, fontWeight: "500", color: theme.mutedForeground }}>Portfolio XIRR</AppText>
        <Pill label="+14.8% p.a." theme={theme} />
      </View>
      <AppText style={{ fontSize: 32, lineHeight: 38, fontWeight: "600", letterSpacing: -0.5, color: theme.success, ...TABULAR }}>
        +₹6,18,900
      </AppText>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 110 }}>
        {SAMPLE_MONTHS.map((month) => (
          <View key={month.label} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
            <View style={{ width: 14, height: month.height, borderRadius: 7, backgroundColor: theme.primary }} />
            <AppText style={{ fontSize: 11, color: theme.mutedForeground }}>{month.label}</AppText>
          </View>
        ))}
      </View>
    </PreviewCard>
  );
}

function PrivacySlide({ theme }: { theme: ResolvedTheme }) {
  return (
    <PreviewCard theme={theme}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.primaryContainer,
            }}
          >
            <EyeOff size={18} color={theme.primary} />
          </View>
          <View>
            <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.foreground }}>Incognito mode</AppText>
            <AppText style={{ fontSize: 12, color: theme.mutedForeground }}>One tap to mask balances</AppText>
          </View>
        </View>
        <Pill label="Active" theme={theme} />
      </View>
      <View style={{ height: 1, backgroundColor: theme.border }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ gap: 4 }}>
          <AppText style={{ fontSize: 12, fontWeight: "500", color: theme.mutedForeground }}>HDFC Savings ••4821</AppText>
          <AppText style={{ fontSize: 18, fontWeight: "600", color: theme.foreground, ...TABULAR }}>₹ ••••••</AppText>
        </View>
        <Pill label="Offline ready" theme={theme} icon={<WifiOff size={12} color={theme.onPrimaryContainer} />} />
      </View>
    </PreviewCard>
  );
}

function QuickAddSlide({ theme }: { theme: ResolvedTheme }) {
  const chipStyle = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.surfaceContainer,
  };
  return (
    <PreviewCard theme={theme}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <AppText style={{ fontSize: 15, fontWeight: "600", color: theme.foreground }}>Quick add</AppText>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.primary,
          }}
        >
          <Plus size={18} color={theme.onPrimary} />
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
        <AppText style={{ fontSize: 22, fontWeight: "600", color: theme.mutedForeground }}>₹</AppText>
        <AppText style={{ fontSize: 32, lineHeight: 38, fontWeight: "600", color: theme.foreground, ...TABULAR }}>420</AppText>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <View style={chipStyle}>
          <Coffee size={13} color={theme.foreground} />
          <AppText style={{ fontSize: 12, fontWeight: "500", color: theme.foreground }}>Dining</AppText>
        </View>
        <View style={chipStyle}>
          <AppText style={{ fontSize: 12, fontWeight: "500", color: theme.foreground }}>Groceries</AppText>
        </View>
        <View style={chipStyle}>
          <AppText style={{ fontSize: 12, fontWeight: "500", color: theme.foreground }}>UPI · HDFC</AppText>
        </View>
      </View>
    </PreviewCard>
  );
}

const SLIDE_PREVIEWS: Record<string, (props: { theme: ResolvedTheme }) => ReactNode> = {
  "net-worth": (props) => <NetWorthSlide {...props} />,
  xirr: (props) => <XirrSlide {...props} />,
  privacy: (props) => <PrivacySlide {...props} />,
  "quick-add": (props) => <QuickAddSlide {...props} />,
};

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const listRef = useRef<FlatList<SlideCopy>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const isLast = currentIndex === SLIDES.length - 1;
  const slide = SLIDES[currentIndex];

  async function completeOnboarding() {
    try {
      await AsyncStorage.setItem("@kashmap/has-seen-onboarding", "true");
    } finally {
      router.replace("/login");
    }
  }

  function handleNext() {
    if (isLast) {
      completeOnboarding();
      return;
    }
    const nextIndex = currentIndex + 1;
    setCurrentIndex(nextIndex);
    listRef.current?.scrollToOffset({ offset: nextIndex * SCREEN_WIDTH, animated: true });
  }

  function handleMomentumScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setCurrentIndex(Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={["top", "bottom"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.primary,
            }}
          >
            <AppText style={{ fontSize: 16, fontWeight: "600", color: theme.onPrimary }}>₹</AppText>
          </View>
          <AppText style={{ fontSize: 16, fontWeight: "600", color: theme.foreground }}>KashMap</AppText>
        </View>
        {!isLast && (
          <Pressable
            onPress={completeOnboarding}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            hitSlop={12}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
          >
            <AppText style={{ fontSize: 14, fontWeight: "500", color: theme.mutedForeground }}>Skip</AppText>
          </Pressable>
        )}
      </View>

      <View style={{ flex: 1, justifyContent: "center" }}>
        <FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          style={{ flexGrow: 0 }}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: SCREEN_WIDTH, offset: SCREEN_WIDTH * index, index })}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          renderItem={({ item }) => (
            <View style={{ width: SCREEN_WIDTH, paddingHorizontal: CARD_MARGIN, justifyContent: "center" }}>
              {SLIDE_PREVIEWS[item.id]({ theme })}
            </View>
          )}
        />
      </View>

      <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 24 }}>
        <View style={{ alignItems: "center", gap: 8, minHeight: 96, paddingHorizontal: 8 }}>
          <AppText
            accessibilityRole="header"
            style={{
              fontSize: 24,
              lineHeight: 30,
              fontWeight: "600",
              letterSpacing: -0.3,
              textAlign: "center",
              color: theme.foreground,
            }}
          >
            {slide.title}
          </AppText>
          <AppText style={{ fontSize: 14, lineHeight: 20, textAlign: "center", color: theme.mutedForeground }}>
            {slide.description}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 }}>
          {SLIDES.map((item, index) => {
            const inputRange = [(index - 1) * SCREEN_WIDTH, index * SCREEN_WIDTH, (index + 1) * SCREEN_WIDTH];
            const dotWidth = scrollX.interpolate({ inputRange, outputRange: [8, 28, 8], extrapolate: "clamp" });
            const opacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: "clamp" });
            return (
              <Animated.View
                key={item.id}
                style={{ height: 8, width: dotWidth, borderRadius: 4, backgroundColor: theme.primary, opacity }}
              />
            );
          })}
        </View>

        <Button
          variant="primary"
          size="lg"
          className="w-full rounded-full"
          onPress={handleNext}
          trailingIcon={
            isLast ? (
              <Check size={18} color={theme.onPrimary} />
            ) : (
              <ArrowRight size={18} color={theme.onPrimary} />
            )
          }
        >
          {isLast ? "Get started" : "Continue"}
        </Button>
      </View>
    </SafeAreaView>
  );
}
