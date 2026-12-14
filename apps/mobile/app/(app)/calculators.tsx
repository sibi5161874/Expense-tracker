import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { calculateLumpsumFutureValue, calculatePnL, calculateSipFutureValue, calculateWAC } from "@repo/shared/logic";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { SliderField } from "@/components/common/SliderField";
import { formatSmartINR } from "@/components/common/AmountText";
import { formatSignedPct } from "@/lib/portfolioView";
import { useTheme } from "@/theme/ThemeProvider";

type CalcType = "sip" | "lumpsum" | "average" | "pnl";

const CALCS: Array<{ value: CalcType; label: string }> = [
  { value: "sip", label: "SIP" },
  { value: "lumpsum", label: "Lumpsum" },
  { value: "average", label: "Stock average" },
  { value: "pnl", label: "P&L" },
];

// Calculators are planning tools, not balances, so they show full figures even in Incognito.
const rupees = (n: number) => formatSmartINR(Math.round(n));
const percent = (n: number) => `${n.toFixed(1)}%`;
const years = (n: number) => `${n} ${n === 1 ? "yr" : "yrs"}`;
const units = (n: number) => n.toLocaleString("en-IN");

interface Split {
  label: string;
  value: number;
  color: string;
}

function ResultCard({ title, value, valueColor, split, stats }: { title: string; value: string; valueColor?: string; split?: [Split, Split]; stats: Array<{ label: string; value: string; color?: string }> }) {
  const { theme } = useTheme();
  const total = split ? Math.max(0, split[0].value) + Math.max(0, split[1].value) : 0;
  return (
    <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5" accessible accessibilityLabel={`${title} ${value}`}>
      <View className="gap-1">
        <AppText variant="labelLg" className="text-on-surface-variant">
          {title}
        </AppText>
        <AppText variant="displayMd" style={{ color: valueColor ?? theme.foreground }} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
      </View>
      {split && total > 0 ? (
        <View className="gap-2">
          <View className="h-3 flex-row gap-1 overflow-hidden rounded-full">
            <View style={{ flex: Math.max(0, split[0].value) / total, backgroundColor: split[0].color, borderRadius: 999 }} />
            <View style={{ flex: Math.max(0, split[1].value) / total, backgroundColor: split[1].color, borderRadius: 999 }} />
          </View>
          <View className="flex-row justify-between">
            {split.map((s) => (
              <View key={s.label} className="flex-row items-center gap-2">
                <View className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <AppText variant="bodyMd" className="text-on-surface-variant">
                  {s.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View className="flex-row border-t border-outline-variant" style={{ paddingTop: 16 }}>
        {stats.map((s, i) => (
          <View key={s.label} className="flex-1 gap-1" style={{ paddingLeft: i === 0 ? 0 : 12, borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: theme.outlineVariant }}>
            <AppText variant="labelMd" className="text-on-surface-variant" numberOfLines={1}>
              {s.label}
            </AppText>
            <AppText variant="monoSm" style={{ color: s.color ?? theme.foreground }} numberOfLines={1} adjustsFontSizeToFit>
              {s.value}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

function InputsCard({ children }: { children: ReactNode }) {
  return <View className="gap-5 rounded-card border border-outline-variant bg-surface-container-lowest p-5">{children}</View>;
}

function GrowthCalculator({ mode }: { mode: "sip" | "lumpsum" }) {
  const { theme } = useTheme();
  const [amount, setAmount] = useState(mode === "sip" ? 15000 : 500000);
  const [rate, setRate] = useState(12);
  const [period, setPeriod] = useState(10);
  const invested = mode === "sip" ? amount * 12 * period : amount;
  const future = mode === "sip" ? calculateSipFutureValue(amount, rate, period) : calculateLumpsumFutureValue(amount, rate, period);
  const returns = Math.max(0, future - invested);
  return (
    <>
      <ResultCard
        title={`Value in ${years(period)}`}
        value={rupees(future)}
        split={[
          { label: "Invested", value: invested, color: theme.lavenderTint },
          { label: "Est. returns", value: returns, color: theme.primary },
        ]}
        stats={[
          { label: "Invested", value: rupees(invested) },
          { label: "Est. returns", value: rupees(returns), color: theme.success },
          { label: "Multiple", value: invested > 0 ? `${(future / invested).toFixed(2)}x` : "—", color: theme.success },
        ]}
      />
      <InputsCard>
        {mode === "sip" ? (
          <SliderField label="Monthly SIP" value={amount} onChange={setAmount} min={500} max={200000} step={500} format={rupees} />
        ) : (
          <SliderField label="One-time amount" value={amount} onChange={setAmount} min={1000} max={10000000} step={1000} format={rupees} />
        )}
        <SliderField label="Expected return (p.a.)" value={rate} onChange={setRate} min={1} max={30} step={0.5} format={percent} />
        <SliderField label="Time period" value={period} onChange={setPeriod} min={1} max={40} step={1} format={years} />
      </InputsCard>
      <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
        {mode === "sip"
          ? "Assumes the same amount every month, invested at the start of the month, compounding monthly. Returns are not guaranteed."
          : "Assumes yearly compounding at a fixed rate. Returns are not guaranteed."}
      </AppText>
    </>
  );
}

function AverageCalculator() {
  const { theme } = useTheme();
  const [qty1, setQty1] = useState(50);
  const [price1, setPrice1] = useState(1500);
  const [qty2, setQty2] = useState(50);
  const [price2, setPrice2] = useState(1200);
  const average = calculateWAC([
    { qty: qty1, price: price1 },
    { qty: qty2, price: price2 },
  ]);
  const change = price1 > 0 ? ((average - price1) / price1) * 100 : 0;
  return (
    <>
      <ResultCard
        title="New average price"
        value={rupees(average)}
        valueColor={theme.foreground}
        stats={[
          { label: "Total quantity", value: units(qty1 + qty2) },
          { label: "Total cost", value: rupees(qty1 * price1 + qty2 * price2) },
          { label: "vs first buy", value: formatSignedPct(change), color: change <= 0 ? theme.success : theme.destructive },
        ]}
      />
      <InputsCard>
        <AppText variant="titleMd">Existing holding</AppText>
        <SliderField label="Quantity" value={qty1} onChange={setQty1} min={1} max={5000} step={1} format={units} />
        <SliderField label="Average price" value={price1} onChange={setPrice1} min={1} max={100000} step={1} format={rupees} />
        <AppText variant="titleMd">New buy</AppText>
        <SliderField label="Quantity" value={qty2} onChange={setQty2} min={1} max={5000} step={1} format={units} />
        <SliderField label="Buy price" value={price2} onChange={setPrice2} min={1} max={100000} step={1} format={rupees} />
      </InputsCard>
    </>
  );
}

function PnlCalculator() {
  const { theme } = useTheme();
  const [buy, setBuy] = useState(100);
  const [sell, setSell] = useState(150);
  const [qty, setQty] = useState(50);
  const result = calculatePnL(buy, qty, sell);
  const tone = result.totalPnl >= 0 ? theme.success : theme.destructive;
  return (
    <>
      <ResultCard
        title={result.totalPnl >= 0 ? "Profit" : "Loss"}
        value={`${result.totalPnl < 0 ? "-" : ""}${rupees(Math.abs(result.totalPnl))}`}
        valueColor={tone}
        stats={[
          { label: "Buy value", value: rupees(buy * qty) },
          { label: "Sell value", value: rupees(sell * qty) },
          { label: "Return", value: formatSignedPct(result.pctReturn), color: tone },
        ]}
      />
      <InputsCard>
        <SliderField label="Buy price" value={buy} onChange={setBuy} min={1} max={100000} step={1} format={rupees} />
        <SliderField label="Sell price" value={sell} onChange={setSell} min={1} max={100000} step={1} format={rupees} />
        <SliderField label="Quantity" value={qty} onChange={setQty} min={1} max={10000} step={1} format={units} />
      </InputsCard>
      <AppText variant="bodyMd" className="px-1 text-on-surface-variant">
        Before brokerage, STT and taxes.
      </AppText>
    </>
  );
}

const BODY: Record<CalcType, () => ReactNode> = {
  sip: () => <GrowthCalculator key="sip" mode="sip" />,
  lumpsum: () => <GrowthCalculator key="lumpsum" mode="lumpsum" />,
  average: () => <AverageCalculator />,
  pnl: () => <PnlCalculator />,
};

export default function CalculatorsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState<CalcType>("sip");
  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack title="Calculators" />
      <View className="border-b border-outline-variant">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
          {CALCS.map((c) => (
            <Chip key={c.value} label={c.label} selected={active === c.value} onPress={() => setActive(c.value)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 32, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {BODY[active]()}
      </ScrollView>
    </SafeAreaView>
  );
}
