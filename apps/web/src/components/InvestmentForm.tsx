'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { investmentLogSchema, type InvestmentLogInput } from '@repo/shared/schemas';
import { buildInvestmentLogMirrorTransaction } from '@repo/shared/logic';
import { parseSupabaseError, formatINR } from '@repo/shared/utils';
import { useAccounts } from '@/hooks/useAccounts';
import { useHoldings } from '@/hooks/useHoldings';
import { useInvestmentLog } from '@/hooks/useInvestmentLog';
import { useRefreshPrices } from '@/hooks/useRefreshPrices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { AccountSelectField } from '@/components/shared/form-fields/AccountSelectField';
import { NotesField } from '@/components/shared/form-fields/NotesField';
import { QuickAddParseHints, type QuickAddParseHintsProps } from '@/components/shared/QuickAddParseHints';
import { InvestmentActionFields } from '@/components/investments/InvestmentActionFields';
import { MutualFundPicker } from '@/components/investments/MutualFundPicker';
import { useDialogState } from '@/hooks/useDialogState';

type AssetType = InvestmentLogInput['asset_type'];

interface AssetFieldConfig {
  symbolLabel: string;
  symbolPlaceholder: string;
  exchangeLabel: string;
  exchangePlaceholder: string;
  showExchange: boolean;
  helperText?: string;
  /** Issue #20: a plain free-text Exchange field was prone to casing/typo errors (`nse`,
   * `Nse`). A hard `<Select>` locked to just these values would break the real case this app
   * already supports — US-listed stocks/ETFs (`AAPL` on NASDAQ) — so this is suggestions via
   * `<datalist>`, not a closed enum: pick one to avoid a typo, or type anything else that's
   * real. Only set for Stock/ETF, where "exchange" genuinely means a stock exchange; every
   * other asset type's exchange field means something else entirely (AMC, wallet, issuer,
   * location) and has no fixed set of values to suggest. */
  exchangeSuggestions?: string[];
}

const ASSET_CONFIG: Record<AssetType, AssetFieldConfig> = {
  Stock: {
    symbolLabel: 'Stock / Ticker Symbol',
    symbolPlaceholder: 'e.g., RELIANCE, HDFCBANK, AAPL',
    exchangeLabel: 'Exchange',
    exchangePlaceholder: 'e.g., NSE, BSE, NASDAQ',
    showExchange: true,
    exchangeSuggestions: ['NSE', 'BSE', 'NASDAQ', 'NYSE'],
  },
  ETF: {
    symbolLabel: 'ETF Symbol / Name',
    symbolPlaceholder: 'e.g., NIFTYBEES, GOLDBEES, SPY',
    exchangeLabel: 'Exchange',
    exchangePlaceholder: 'e.g., NSE, BSE',
    showExchange: true,
    exchangeSuggestions: ['NSE', 'BSE'],
  },
  'Mutual Fund': {
    symbolLabel: 'Scheme / Fund Name',
    symbolPlaceholder: 'e.g., Parag Parikh Flexi Cap, Quant Small Cap',
    exchangeLabel: 'AMC / Registrar',
    exchangePlaceholder: 'e.g., HDFC MF, CAMS, AMFI',
    showExchange: false,
  },
  Crypto: {
    symbolLabel: 'Coin / Token Symbol',
    symbolPlaceholder: 'e.g., BTC, ETH, SOL, USDT',
    exchangeLabel: 'Exchange / Wallet',
    exchangePlaceholder: 'e.g., Binance, CoinDCX, Ledger',
    showExchange: true,
    helperText: 'Priced from USD pair (e.g. BTC becomes BTC-USD).',
  },
  Bond: {
    symbolLabel: 'Bond / Security Name',
    symbolPlaceholder: 'e.g., 7.18% GS 2033, SGB 2028, Sovereign Gold Bond',
    exchangeLabel: 'Issuer / Category',
    exchangePlaceholder: 'e.g., RBI, Govt of India, Corporate',
    showExchange: true,
  },
  Other: {
    symbolLabel: 'Asset Name / Description',
    symbolPlaceholder: 'e.g., 24K Digital Gold, 2BHK Rental Flat',
    exchangeLabel: 'Location / Platform',
    exchangePlaceholder: 'e.g., MMTC-PAMP, City / Registry',
    showExchange: true,
  },
};

/** Funds are priced from AMFI and crypto from a USD pair, so neither has an exchange to ask
 * about — these values just satisfy the (required) exchange column and say where the price comes from. */
const AUTO_EXCHANGE: Partial<Record<AssetType, string>> = { 'Mutual Fund': 'AMFI', Crypto: 'CRYPTO' };

interface InvestmentFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  editing?: { id: string } & InvestmentLogInput;
  initialValues?: Partial<InvestmentLogInput>;
  parseHints?: QuickAddParseHintsProps;
}

export function InvestmentForm({ onSuccess, onCancel, editing, initialValues, parseHints }: InvestmentFormProps) {
  const { open, setOpen, handleClose, handleSuccess, onOpenChangeComplete } = useDialogState({
    onSuccess,
    onCancel,
  });
  const { data: accounts } = useAccounts(true);
  const { createInvestmentLog, updateInvestmentLog } = useInvestmentLog();
  const { refresh } = useRefreshPrices();
  const [formError, setFormError] = useState<string | null>(null);
  const { data: holdings } = useHoldings();

  const form = useForm<InvestmentLogInput>({
    resolver: zodResolver(investmentLogSchema),
    defaultValues: editing ?? {
      action: initialValues?.action ?? 'BUY',
      asset_type: initialValues?.asset_type ?? 'Stock',
      symbol: initialValues?.symbol ?? '',
      quantity: initialValues?.quantity,
      price: initialValues?.price,
      fees: initialValues?.fees ?? 0,
      exchange: initialValues?.exchange ?? (initialValues?.asset_type === 'Mutual Fund' ? 'AMFI' : initialValues?.asset_type === 'Crypto' ? 'CRYPTO' : 'NSE'),
      linked_account_id: initialValues?.linked_account_id ?? '',
      notes: initialValues?.notes ?? '',
      date: initialValues?.date ?? new Date().toISOString().split('T')[0],
    },
  });

  const action = form.watch('action');
  const assetType = form.watch('asset_type') ?? 'Stock';
  const symbol = form.watch('symbol');
  const isFund = assetType === 'Mutual Fund';
  const currentAssetConfig = ASSET_CONFIG[assetType] ?? ASSET_CONFIG.Stock;

  // Investment entries mirror their cash side into a real transaction against the linked
  // account (see createInvestmentLog) — this preview surfaces that *before* saving, so a BUY
  // never silently debits an account the user wasn't expecting.
  const linkedAccountId = form.watch('linked_account_id');
  const date = form.watch('date');
  const quantity = form.watch('quantity');
  const price = form.watch('price');
  const fees = form.watch('fees');
  const mirrorPreview = useMemo(() => {
    if (!linkedAccountId || quantity == null || price == null) return null;
    return buildInvestmentLogMirrorTransaction({
      date,
      symbol: symbol ?? '',
      action,
      quantity,
      price,
      fees: fees ?? 0,
      linked_account_id: linkedAccountId,
    });
  }, [linkedAccountId, date, symbol, action, quantity, price, fees]);
  const linkedAccountName = accounts?.find((a) => a.id === linkedAccountId)?.name;

  function handleAssetTypeChange(next: AssetType) {
    const prev = form.getValues('asset_type');
    form.setValue('asset_type', next);
    if (next === prev) return;

    // A fund's symbol is an AMFI scheme code and everything else's is a ticker — neither is valid
    // as the other, so switching across that line clears it rather than leaving a wrong value.
    if (next === 'Mutual Fund' || prev === 'Mutual Fund') form.setValue('symbol', '');

    const auto = AUTO_EXCHANGE[next];
    const currentExchange = form.getValues('exchange');
    if (auto) form.setValue('exchange', auto);
    else if (currentExchange === 'AMFI' || currentExchange === 'CRYPTO') form.setValue('exchange', '');
  }

  async function onSubmit(data: InvestmentLogInput) {
    setFormError(null);
    try {
      if (data.action === 'BONUS' || data.action === 'SPLIT') {
        data.price = 0;
        data.fees = data.fees ?? 0;
        if (!data.quantity && data.bonus_split_extra_units) {
          data.quantity = data.bonus_split_extra_units;
        }
        if (!data.bonus_split_extra_units && data.quantity) {
          data.bonus_split_extra_units = data.quantity;
        }
      } else if (data.action === 'DIVIDEND') {
        data.quantity = data.quantity ?? 0;
        data.fees = data.fees ?? 0;
      }

      if (editing) {
        await updateInvestmentLog({ id: editing.id, data });
      } else {
        await createInvestmentLog(data);
        // A fund's name and NAV come from the price refresh, so fetch them now rather than leaving
        // the new holding showing a bare scheme code until the next automatic refresh.
        if (data.asset_type === 'Mutual Fund') refresh().catch(() => undefined);
      }
      handleSuccess();
    } catch (error) {
      setFormError(parseSupabaseError(error as Error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={onOpenChangeComplete}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit Investment' : 'Add Investment'}</DialogTitle>
          {parseHints && <QuickAddParseHints {...parseHints} />}
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <DialogBody>
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl>
                    <DatePicker value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="asset_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Asset Type</FormLabel>
                  <Select onValueChange={(v) => handleAssetTypeChange(v as AssetType)} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Stock">Stock</SelectItem>
                      <SelectItem value="ETF">ETF</SelectItem>
                      <SelectItem value="Mutual Fund">Mutual Fund</SelectItem>
                      <SelectItem value="Crypto">Crypto</SelectItem>
                      <SelectItem value="Bond">Bond</SelectItem>
                      <SelectItem value="Other">Other (Gold / Real Estate)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="symbol"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{currentAssetConfig.symbolLabel}</FormLabel>
                  <FormControl>
                    {isFund ? (
                      <MutualFundPicker
                        value={symbol ?? ''}
                        onSelect={(scheme) => {
                          form.setValue('symbol', scheme.schemeCode, { shouldValidate: true });
                          form.setValue('exchange', 'AMFI');
                        }}
                        onClear={() => form.setValue('symbol', '')}
                      />
                    ) : (
                      <>
                        {/* Issue #20: existing holdings are now suggested as the user types,
                            instead of a bare free-text field with zero autocomplete — a
                            native <datalist> rather than a custom combobox, since the browser's
                            own suggestion UI already does fuzzy substring matching for free. */}
                        <Input placeholder={currentAssetConfig.symbolPlaceholder} list="investment-symbol-suggestions" {...field} />
                        <datalist id="investment-symbol-suggestions">
                          {(holdings ?? []).map((h) => (
                            <option key={h.symbol} value={h.symbol}>
                              {h.display_name ?? h.symbol}
                            </option>
                          ))}
                        </datalist>
                      </>
                    )}
                  </FormControl>
                  {currentAssetConfig.helperText && (
                    <p className="text-muted-foreground text-xs">
                      {currentAssetConfig.helperText}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {currentAssetConfig.showExchange && (
              <FormField
                control={form.control}
                name="exchange"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{currentAssetConfig.exchangeLabel}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={currentAssetConfig.exchangePlaceholder}
                        list={currentAssetConfig.exchangeSuggestions ? 'investment-exchange-suggestions' : undefined}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {currentAssetConfig.exchangeSuggestions && (
              <datalist id="investment-exchange-suggestions">
                {currentAssetConfig.exchangeSuggestions.map((ex) => (
                  <option key={ex} value={ex} />
                ))}
              </datalist>
            )}

            <FormField
              control={form.control}
              name="action"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Action</FormLabel>
                  <Select
                    onValueChange={(v) => {
                      field.onChange(v);
                      if (v === 'BONUS' || v === 'SPLIT') {
                        form.setValue('price', 0);
                        form.setValue('fees', 0);
                      } else if (v === 'DIVIDEND') {
                        form.setValue('quantity', 0);
                        form.setValue('fees', 0);
                      }
                    }}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="BUY">BUY</SelectItem>
                      <SelectItem value="SELL">SELL</SelectItem>
                      <SelectItem value="SIP">SIP</SelectItem>
                      <SelectItem value="DIVIDEND">DIVIDEND</SelectItem>
                      <SelectItem value="BONUS">BONUS</SelectItem>
                      <SelectItem value="SPLIT">SPLIT</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <InvestmentActionFields control={form.control} action={action} assetType={assetType} />

            <AccountSelectField
              control={form.control}
              name="linked_account_id"
              label="Linked Account"
              accounts={accounts}
            />

            {mirrorPreview && linkedAccountName && (
              <p className="text-muted-foreground text-xs">
                A {formatINR(mirrorPreview.amount)} {mirrorPreview.type.toLowerCase()} will be recorded in {linkedAccountName}.
              </p>
            )}

            <NotesField control={form.control} name="notes" />

            {formError && <p className="text-destructive text-sm">{formError}</p>}

            </DialogBody>

            <DialogFooter className="sm:justify-stretch">
              <Button type="button" variant="outline" className="flex-1" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Save Investment'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
