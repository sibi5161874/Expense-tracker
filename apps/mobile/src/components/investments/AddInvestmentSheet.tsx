import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, X } from "lucide-react-native";
import { investmentLogSchema, type InvestmentLogInput } from "@repo/shared/schemas";
import type { Account } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { IconButton } from "@/components/common/IconButton";
import { InlineAlert } from "@/components/common/InlineAlert";
import { NumberField } from "@/components/common/NumberField";
import { QuickAddParseHints, type QuickAddParseHintsProps } from "@/components/common/QuickAddParseHints";
import { TextField } from "@/components/common/TextField";
import { MutualFundPicker } from "@/components/investments/MutualFundPicker";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme } from "@/theme/ThemeProvider";

interface AddInvestmentSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: InvestmentLogInput) => Promise<unknown> | void;
  accounts: Account[];
  editing?: InvestmentLogInput;
  initialValues?: Partial<InvestmentLogInput>;
  parseHints?: QuickAddParseHintsProps;
  onDelete?: () => void;
}

type Action = InvestmentLogInput["action"];
type AssetType = InvestmentLogInput["asset_type"];

const ACTIONS: Array<{ value: Action; label: string }> = [
  { value: "BUY", label: "Buy" },
  { value: "SIP", label: "SIP" },
  { value: "SELL", label: "Sell" },
  { value: "DIVIDEND", label: "Dividend" },
  { value: "BONUS", label: "Bonus" },
  { value: "SPLIT", label: "Split" },
];

const ASSET_TYPES: AssetType[] = ["Stock", "ETF", "Mutual Fund", "Crypto", "Bond", "Other"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Units and price matter for trades; a dividend is one amount; bonus and split only add units. */
function sanitize(data: InvestmentLogInput): InvestmentLogInput {
  const corporateAction = data.action === "BONUS" || data.action === "SPLIT";
  return {
    ...data,
    symbol: data.symbol.trim().toUpperCase(),
    exchange: data.exchange.trim().toUpperCase(),
    quantity: data.action === "DIVIDEND" ? 0 : (data.quantity ?? 0),
    price: corporateAction ? 0 : (data.price ?? 0),
    fees: corporateAction ? 0 : (data.fees ?? 0),
    bonus_split_extra_units: corporateAction ? (data.quantity ?? 0) : undefined,
    notes: data.notes?.trim() || null,
  };
}

export function AddInvestmentSheet({ visible, onClose, onSubmit, accounts, editing, initialValues, parseHints, onDelete }: AddInvestmentSheetProps) {
  const { theme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const today = isoDaysAgo(0);
  const form = useForm<InvestmentLogInput>({
    resolver: zodResolver(investmentLogSchema),
    defaultValues: editing ?? {
      action: initialValues?.action ?? "BUY",
      asset_type: initialValues?.asset_type ?? "Stock",
      symbol: initialValues?.symbol ?? "",
      exchange: initialValues?.exchange ?? "NSE",
      quantity: initialValues?.quantity,
      price: initialValues?.price,
      date: initialValues?.date ?? today,
      fees: initialValues?.fees ?? 0,
      linked_account_id: initialValues?.linked_account_id ?? null,
      notes: initialValues?.notes ?? null,
    },
  });
  const action = form.watch("action");
  const assetType = form.watch("asset_type");
  const date = form.watch("date");
  const linked = form.watch("linked_account_id");
  const isFund = assetType === "Mutual Fund";
  const isTrade = action === "BUY" || action === "SIP" || action === "SELL";
  const quantity = form.watch("quantity") ?? 0;
  const price = form.watch("price") ?? 0;

  async function save(data: InvestmentLogInput) {
    setError(null);
    if (!ISO_DATE.test(data.date)) {
      form.setError("date", { message: "Use the format YYYY-MM-DD." });
      return;
    }
    try {
      await onSubmit(sanitize(data));
      form.reset();
      onClose();
    } catch (err) {
      setError(`Could not save this entry: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const title = editing ? "Edit investment" : "Log investment";

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <View className="flex-row items-center border-b border-outline-variant px-2 pb-3">
        <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
        <AppText variant="titleLg" className="flex-1 text-center" accessibilityRole="header">
          {title}
        </AppText>
        {editing && onDelete ? (
          <IconButton onPress={onDelete} accessibilityLabel="Delete this entry" icon={<Trash2 size={20} color={theme.destructive} />} />
        ) : (
          <View className="size-11" />
        )}
      </View>
      {parseHints ? <QuickAddParseHints {...parseHints} /> : null}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 18 }}
        style={{ flexShrink: 1 }}
      >
          {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

          <View className="gap-2">
            <AppText variant="labelLg">Type</AppText>
            <View className="flex-row flex-wrap gap-2">
              {ACTIONS.map((a) => (
                <Chip key={a.value} label={a.label} selected={action === a.value} onPress={() => form.setValue("action", a.value, { shouldValidate: true })} />
              ))}
            </View>
          </View>

          <View className="gap-2">
            <AppText variant="labelLg">Asset</AppText>
            <View className="flex-row flex-wrap gap-2">
              {ASSET_TYPES.map((t) => (
                <Chip key={t} label={t} selected={assetType === t} onPress={() => form.setValue("asset_type", t, { shouldValidate: true })} />
              ))}
            </View>
          </View>

          {isFund ? (
            <Controller
              control={form.control}
              name="symbol"
              render={({ field }) => (
                <MutualFundPicker
                  value={field.value}
                  onSelect={(scheme) => {
                    field.onChange(scheme.schemeCode);
                    form.setValue("exchange", "AMFI");
                  }}
                  onClear={() => field.onChange("")}
                />
              )}
            />
          ) : (
            <View className="flex-row gap-3">
              <View style={{ flex: 2 }}>
                <Controller
                  control={form.control}
                  name="symbol"
                  render={({ field, fieldState }) => (
                    <TextField label="Symbol" value={field.value} onChangeText={field.onChange} autoCapitalize="characters" placeholder="INFY" error={fieldState.error?.message} />
                  )}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Controller
                  control={form.control}
                  name="exchange"
                  render={({ field, fieldState }) => <TextField label="Exchange" value={field.value} onChangeText={field.onChange} autoCapitalize="characters" placeholder="NSE" error={fieldState.error?.message} />}
                />
              </View>
            </View>
          )}

          {isTrade ? (
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Controller
                  control={form.control}
                  name="quantity"
                  render={({ field, fieldState }) => <NumberField label={isFund ? "Units" : "Quantity"} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
                />
              </View>
              <View className="flex-1">
                <Controller
                  control={form.control}
                  name="price"
                  render={({ field, fieldState }) => <NumberField label={isFund ? "NAV (₹)" : "Price (₹)"} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
                />
              </View>
            </View>
          ) : null}

          {action === "DIVIDEND" ? (
            <Controller
              control={form.control}
              name="price"
              render={({ field, fieldState }) => <NumberField label="Dividend received (₹)" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
            />
          ) : null}

          {action === "BONUS" || action === "SPLIT" ? (
            <Controller
              control={form.control}
              name="quantity"
              render={({ field, fieldState }) => (
                <NumberField
                  label={action === "BONUS" ? "Bonus shares received" : "Extra units from the split"}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  helperText="Your average cost per unit drops; the total cost stays the same."
                />
              )}
            />
          ) : null}

          {isTrade ? (
            <Controller
              control={form.control}
              name="fees"
              render={({ field, fieldState }) => (
                <NumberField
                  label="Charges (₹)"
                  value={field.value}
                  onChange={(v) => field.onChange(v ?? 0)}
                  error={fieldState.error?.message}
                  helperText={quantity > 0 && price > 0 ? `Trade value ${formatTradeValue(quantity * price)} before charges.` : "Brokerage, STT, stamp duty and GST together."}
                />
              )}
            />
          ) : null}

          <View className="gap-2">
            <Controller
              control={form.control}
              name="date"
              render={({ field, fieldState }) => <TextField label="Date" value={field.value} onChangeText={field.onChange} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" error={fieldState.error?.message} />}
            />
            <View className="flex-row gap-2">
              <Chip label="Today" selected={date === today} onPress={() => form.setValue("date", today, { shouldValidate: true })} />
              <Chip label="Yesterday" selected={date === isoDaysAgo(1)} onPress={() => form.setValue("date", isoDaysAgo(1), { shouldValidate: true })} />
            </View>
          </View>

          {accounts.length > 0 ? (
            <View className="gap-2">
              <AppText variant="labelLg">Paid from / credited to</AppText>
              <View className="flex-row flex-wrap gap-2">
                <Chip label="Don't link" selected={!linked} onPress={() => form.setValue("linked_account_id", null)} />
                {accounts.map((a) => (
                  <Chip key={a.id} label={a.name} selected={linked === a.id} onPress={() => form.setValue("linked_account_id", a.id)} />
                ))}
              </View>
              <AppText variant="bodyMd" className="text-on-surface-variant">
                Linking records the cash movement in that account, so its balance stays right.
              </AppText>
            </View>
          ) : null}

          <Controller
            control={form.control}
            name="notes"
            render={({ field }) => <TextField label="Notes (optional)" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Broker, folio, reason" />}
          />
      </ScrollView>

      <View className="border-t border-outline-variant" style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
        <Button size="lg" className="w-full" onPress={form.handleSubmit(save)} loading={form.formState.isSubmitting} disabled={form.formState.isSubmitting}>
          {editing ? "Save changes" : "Save entry"}
        </Button>
      </View>
    </BottomSheet>
  );
}

function formatTradeValue(value: number): string {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
