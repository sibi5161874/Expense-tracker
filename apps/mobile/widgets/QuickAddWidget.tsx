import { FlexWidget, TextWidget, type HexColor } from "react-native-android-widget";

interface QuickAddWidgetProps {
  theme?: "light" | "dark";
}

const PALETTE: Record<
  "light" | "dark",
  { card: HexColor; foreground: HexColor; divider: HexColor }
> = {
  light: { card: "#FFFFFF", foreground: "#1A1A1A", divider: "#E5E7EB" },
  dark: { card: "#151922", foreground: "#F8FAFC", divider: "#2A2F3A" },
};

const EXPENSE_COLOR: HexColor = "#D32F2F";
const INCOME_COLOR: HexColor = "#239848";

function QuickAddButton({
  uri,
  symbol,
  label,
  color,
  foreground,
}: {
  uri: string;
  symbol: string;
  label: string;
  color: HexColor;
  foreground: HexColor;
}) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{
        flex: 1,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "match_parent",
      }}
    >
      <TextWidget text={symbol} style={{ fontSize: 22, fontWeight: "700", color }} />
      <TextWidget
        text={label}
        style={{ fontSize: 11, fontWeight: "500", color: foreground, marginTop: 2 }}
      />
    </FlexWidget>
  );
}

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
      }}
    >
      <QuickAddButton
        uri="moneymanager://quick-add?type=expense"
        symbol="−"
        label="Expense"
        color={EXPENSE_COLOR}
        foreground={palette.foreground}
      />
      <FlexWidget style={{ width: 1, height: "match_parent", backgroundColor: palette.divider }} />
      <QuickAddButton
        uri="moneymanager://quick-add?type=income"
        symbol="+"
        label="Income"
        color={INCOME_COLOR}
        foreground={palette.foreground}
      />
    </FlexWidget>
  );
}
