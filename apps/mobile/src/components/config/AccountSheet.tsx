import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { accountSchema, type AccountInput } from "@repo/shared/schemas";
import { SUPPORTED_CURRENCIES } from "@repo/shared/logic";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { NumberField } from "@/components/common/NumberField";
import { SettingsRow } from "@/components/common/SettingsRow";
import { Switch } from "@/components/common/Switch";
import { TextField } from "@/components/common/TextField";
import { ConfigSheetFrame, saveErrorText } from "@/components/config/ConfigSheetFrame";
import { ACCOUNT_TYPE_PRESETS } from "@/lib/configView";

interface AccountSheetProps {
  visible: boolean;
  editing?: AccountInput;
  onClose: () => void;
  onSubmit: (data: AccountInput) => Promise<unknown>;
  onDelete?: () => void;
  /** Accounts with transactions can't be deleted (FK is on delete restrict); say so instead. */
  hasTransactions?: boolean;
}

const DEFAULTS: AccountInput = { name: "", type: "Bank", opening_balance: 0, currency: "INR", is_active: true };

export function AccountSheet({ visible, editing, onClose, onSubmit, onDelete, hasTransactions }: AccountSheetProps) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<AccountInput>({ resolver: zodResolver(accountSchema), defaultValues: editing ?? DEFAULTS });
  const type = form.watch("type");
  const currency = form.watch("currency");

  async function save(data: AccountInput) {
    setError(null);
    try {
      await onSubmit({ ...data, name: data.name.trim(), type: data.type.trim() });
      onClose();
    } catch (err) {
      setError(saveErrorText("account", err));
    }
  }

  return (
    <ConfigSheetFrame
      visible={visible}
      title={editing ? "Edit account" : "New account"}
      saveLabel={editing ? "Save account" : "Add account"}
      saving={form.formState.isSubmitting}
      error={error}
      onClose={onClose}
      onSave={form.handleSubmit(save)}
      onDelete={onDelete}
      deleteLabel="Delete this account"
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField label="Account name" value={field.value} onChangeText={field.onChange} placeholder="HDFC Savings ••4821" error={fieldState.error?.message} />
        )}
      />

      <View className="gap-2">
        <AppText variant="labelLg">Type</AppText>
        <View className="flex-row flex-wrap gap-2">
          {ACCOUNT_TYPE_PRESETS.map((preset) => (
            <Chip key={preset} label={preset} selected={type === preset} onPress={() => form.setValue("type", preset, { shouldValidate: true })} />
          ))}
        </View>
        <Controller
          control={form.control}
          name="type"
          render={({ field, fieldState }) => (
            <TextField label="Or type your own" value={field.value} onChangeText={field.onChange} placeholder="PF, Demat, Loan…" error={fieldState.error?.message} />
          )}
        />
      </View>

      <View className="gap-2">
        <AppText variant="labelLg">Currency</AppText>
        <View className="flex-row flex-wrap gap-2">
          {SUPPORTED_CURRENCIES.map((c) => (
            <Chip key={c.code} label={c.code} selected={currency === c.code} onPress={() => form.setValue("currency", c.code, { shouldValidate: true })} />
          ))}
        </View>
      </View>

      <Controller
        control={form.control}
        name="opening_balance"
        render={({ field, fieldState }) => (
          <NumberField
            label={`Opening balance (${currency})`}
            value={field.value}
            onChange={(v) => field.onChange(v ?? 0)}
            error={fieldState.error?.message}
            helperText="The balance before your first logged transaction. Transactions move it from here."
          />
        )}
      />

      <Controller
        control={form.control}
        name="is_active"
        render={({ field }) => (
          <View className="overflow-hidden rounded-nested border border-outline-variant">
            <SettingsRow
              label="Active"
              description="Inactive accounts stay in history but drop out of totals and pickers"
              trailing={<Switch value={field.value} onValueChange={field.onChange} />}
            />
          </View>
        )}
      />
      {hasTransactions ? (
        <AppText variant="bodyMd" className="text-on-surface-variant">
          This account has transactions, so it can't be deleted. Turn off Active to hide it from totals and pickers.
        </AppText>
      ) : null}
    </ConfigSheetFrame>
  );
}
