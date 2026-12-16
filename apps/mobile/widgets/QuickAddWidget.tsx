import { FlexWidget, TextWidget, type HexColor } from "react-native-android-widget";

interface QuickAddWidgetProps {
  theme?: "light" | "dark";
}

const PALETTE: Record<
  "light" | "dark",
  { card: HexColor; foreground: HexColor; muted: HexColor; pill: HexColor; accent: HexColor; onAccent: HexColor }
> = {
  light: {
    card: "#FFFFFF",
    foreground: "#1A1A1A",
    muted: "#6B7280",
    pill: "#F3F4F6",
    accent: "#1967D2",
    onAccent: "#FFFFFF",
  },
  dark: {
    card: "#151922",
    foreground: "#F8FAFC",
    muted: "#94A3B8",
    pill: "#1E2430",
    accent: "#ADC6FF",
    onAccent: "#001A41",
  },
};

/**
 * Home-screen widget, redesigned to match the "Quick Log" mock (see the production-readiness
 * plan's Widget 1 section for the full reasoning). A RemoteViews-based widget can't host a
 * live text field, run speech recognition, or keep its own JS component state the way the
 * HTML mock's in-widget "Listening..."/inline-form steps do, so both real tap targets here
 * deep-link into the app instead of simulating those steps on the widget surface itself:
 * the pill opens the existing text quick-add flow, and "+" opens the existing category picker
 * (UniversalQuickAddSheet, reused via quick-add.tsx's `mode=picker` param) — no mic button,
 * since this app has no speech-recognition feature to wire it to.
 */
export function QuickAddWidget({ theme = "light" }: QuickAddWidgetProps) {
  const palette = PALETTE[theme];

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        backgroundColor: palette.card,
        borderRadius: 20,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 10,
        paddingRight: 10,
      }}
    >
      <FlexWidget
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: palette.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <TextWidget text="K" style={{ fontSize: 16, fontWeight: "700", color: palette.onAccent }} />
      </FlexWidget>

      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: "moneymanager://quick-add" }}
        style={{
          flex: 1,
          height: 36,
          marginLeft: 8,
          marginRight: 8,
          borderRadius: 18,
          backgroundColor: palette.pill,
          alignItems: "flex-start",
          justifyContent: "center",
          paddingLeft: 12,
          paddingRight: 12,
        }}
      >
        <TextWidget text="Quick log" style={{ fontSize: 13, fontWeight: "500", color: palette.muted }} />
      </FlexWidget>

      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: "moneymanager://quick-add?mode=picker" }}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: palette.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <TextWidget text="+" style={{ fontSize: 20, fontWeight: "700", color: palette.onAccent }} />
      </FlexWidget>
    </FlexWidget>
  );
}
