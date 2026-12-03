import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react-native";
import { investmentLogSchema, type InvestmentLogInput } from "@repo/shared/schemas";
import type { Account } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { TextField } from "@/components/common/TextField";
import { PickerField } from "@/components/common/PickerField";
import { Button } from "@/components/common/Button";
import { QuickAddParseHints, type QuickAddParseHintsProps } from "@/components/common/QuickAddParseHints";
import { useTheme } from "@/theme/ThemeProvider";

interface AddInvestmentSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: InvestmentLogInput) => void;
  accounts: Account[];
  editing?: InvestmentLogInput;
  initialValues?: Partial<InvestmentLogInput>;
  parseHints?: QuickAddParseHintsProps;
}

const ACTION_OPTIONS = ["BUY", "SELL", "SIP", "DIVIDEND", "BONUS", "SPLIT"].map((a) => ({ label: a, value: a }));
const ASSET_TYPE_OPTIONS = ["Stock", "ETF", "Mutual Fund", "Crypto", "Bond", "Other"].map((a) => ({
  label: a,
  value: a,
}));

export function AddInvestmentSheet({
  visible,
  onClose,
  onSubmit,
  accounts,
  editing,
  initialValues,
  parseHints,
}: AddInvestmentSheetProps) {
  const { theme } = useTheme();
  const form = useForm<InvestmentLogInput>({
    resolver: zodResolver(investmentLogSchema),
    defaultValues: editing ?? {
      action: initialValues?.action ?? "BUY",
      asset_type: initialValues?.asset_type ?? "Stock",
      symbol: initialValues?.symbol ?? "",
      quantity: initialValues?.quantity,
      price: initialValues?.price,
      date: initialValues?.date ?? new Date().toISOString().split("T")[0],
      fees: 0,
    },
  });
  const accountOptions = accounts.map((a) => ({ label: a.name, value: a.id }));

  const action = form.watch("action");
  const assetType = form.watch("asset_type");
  const isFund = assetType === "Mutual Fund";

  function handleSubmit(data: InvestmentLogInput) {
    const act = data.action;
    const sanitized: InvestmentLogInput = {
      ...data,
      quantity: act === "DIVIDEND" ? 0 : (data.quantity ?? 0),
      price: act === "BONUS" || act === "SPLIT" ? 0 : (data.price ?? 0),
      fees: act === "BONUS" || act === "SPLIT" ? 0 : (data.fees ?? 0),
      bonus_split_extra_units: act === "BONUS" || act === "SPLIT" ? (data.quantity ?? 0) : undefined,
    };
    onSubmit(sanitized);
    form.reset();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView
        className="flex-1"
        edges={["top", "bottom"]}
        style={{ backgroundColor: theme.background }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1"
        >
          {/* Header */}
          <View
            className="flex-row items-center justify-between border-b px-5 py-4"
            style={{
              backgroundColor: theme.surfaceContainer || theme.card,
              borderBottomColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
            }}
          >
            <AppText className="text-lg font-semibold text-foreground">
              {editing ? "Edit Investment" : "New Investment"}
            </AppText>
            <Pressable
              onPress={onClose}
              hitSlop={14}
              className="rounded-full bg-muted/60 p-1.5 active:bg-muted"
            >
              <X size={18} color={theme.foreground} />
            </Pressable>
          </View>

          {parseHints && <QuickAddParseHints {...parseHints} />}

          <ScrollView
            contentContainerClassName="gap-5 p-5 pb-10"
            showsVerticalScrollIndicator={false}
          >
            <View
              className="gap-4 rounded-3xl border p-5 shadow-sm"
              style={{
                backgroundColor: theme.surfaceContainerLow || theme.card,
                borderColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
              }}
            >
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <PickerField
                    label="Action"
                    value={form.watch("action")}
                    options={ACTION_OPTIONS}
                    onChange={(v) => form.setValue("action", v as InvestmentLogInput["action"])}
                  />
                </View>
                <View className="flex-1">
                  <PickerField
                    label="Asset Type"
                    value={form.watch("asset_type")}
                    options={ASSET_TYPE_OPTIONS}
                    onChange={(v) => form.setValue("asset_type", v as InvestmentLogInput["asset_type"])}
                  />
                </View>
              </View>

              <Controller
                control={form.control}
                name="date"
                render={({ field, fieldState }) => (
                  <TextField label="Date" value={field.value} onChangeText={field.onChange} placeholder="YYYY-MM-DD" error={fieldState.error?.message} />
                )}
              />

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Controller
                    control={form.control}
                    name="symbol"
                    render={({ field, fieldState }) => (
                      <TextField label="Symbol" value={field.value} onChangeText={field.onChange} autoCapitalize="characters" placeholder="INFY" error={fieldState.error?.message} />
                    )}
                  />
                </View>
                <View className="flex-1">
                  <Controller
                    control={form.control}
                    name="exchange"
                    render={({ field, fieldState }) => (
                      <TextField label="Exchange" value={field.value} onChangeText={field.onChange} autoCapitalize="characters" placeholder="NSE" error={fieldState.error?.message} />
                    )}
                  />
                </View>
              </View>

              {action !== "DIVIDEND" && action !== "BONUS" && action !== "SPLIT" && (
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Controller
                      control={form.control}
                      name="quantity"
                      render={({ field, fieldState }) => (
                        <TextField
                          label={isFund ? "Units" : "Quantity"}
                          keyboardType="decimal-pad"
                          value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                          onChangeText={(t) => field.onChange(t ? Number(t) : undefined)}
                          placeholder="0"
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  </View>
                  <View className="flex-1">
                    <Controller
                      control={form.control}
                      name="price"
                      render={({ field, fieldState }) => (
                        <TextField
                          label={isFund ? "NAV (₹)" : "Price (₹)"}
                          keyboardType="decimal-pad"
                          value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                          onChangeText={(t) => field.onChange(t ? Number(t) : undefined)}
                          placeholder="0.00"
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  </View>
                </View>
              )}

              {action === "DIVIDEND" && (
                <Controller
                  control={form.control}
                  name="price"
                  render={({ field, fieldState }) => (
                    <TextField
                      label="Dividend Amount (₹)"
                      keyboardType="decimal-pad"
                      value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                      onChangeText={(t) => field.onChange(t ? Number(t) : undefined)}
                      placeholder="0.00"
                      error={fieldState.error?.message}
                    />
                  )}
                />
              )}

              {(action === "BONUS" || action === "SPLIT") && (
                <Controller
                  control={form.control}
                  name="quantity"
                  render={({ field, fieldState }) => (
                    <TextField
                      label={action === "BONUS" ? "Bonus Shares Received" : "Extra Units (Split)"}
                      keyboardType="decimal-pad"
                      value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                      onChangeText={(t) => field.onChange(t ? Number(t) : undefined)}
                      placeholder="0"
                      error={fieldState.error?.message}
                    />
                  )}
                />
              )}

              {action !== "BONUS" && action !== "SPLIT" && (
                <Controller
                  control={form.control}
                  name="fees"
                  render={({ field }) => (
                    <View className="gap-1">
                      <TextField
                        label="Charges / fees (₹)"
                        keyboardType="decimal-pad"
                        value={field.value !== undefined && field.value !== null ? String(field.value) : ""}
                        onChangeText={(t) => field.onChange(t ? Number(t) : 0)}
                        placeholder="0.00"
                      />
                      <AppText className="text-[11px] text-muted-foreground px-1">
                        Brokerage + STT + GST — included in cost basis (buy) / net proceeds (sell).
                      </AppText>
                    </View>
                  )}
                />
              )}

              <Controller
                control={form.control}
                name="linked_account_id"
                render={({ field, fieldState }) => (
                  <PickerField label="Linked Account" value={field.value} options={accountOptions} onChange={field.onChange} error={fieldState.error?.message} />
                )}
              />

              <Controller
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <TextField label="Notes" value={field.value ?? ""} onChangeText={field.onChange} placeholder="Optional notes" multiline />
                )}
              />
            </View>
          </ScrollView>

          {/* Action Footer */}
          <View
            className="flex-row items-center gap-3 border-t p-4"
            style={{
              backgroundColor: theme.surfaceContainer || theme.card,
              borderTopColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
            }}
          >
            <Button
              variant="outline"
              size="lg"
              className="flex-1 h-12 rounded-2xl"
              onPress={onClose}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              size="lg"
              className="flex-1 h-12 rounded-2xl"
              onPress={form.handleSubmit(handleSubmit)}
              disabled={form.formState.isSubmitting}
            >
              {editing ? "Save Changes" : "Save Investment"}
            </Button>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

