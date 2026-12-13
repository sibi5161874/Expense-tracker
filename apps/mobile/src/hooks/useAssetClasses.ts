import type { FieldValues } from "react-hook-form";
import type { z } from "zod";
import {
  assetCryptoSchema,
  assetEpfSchema,
  assetFixedDepositSchema,
  assetGoldSchema,
  assetLoanLiabilitySchema,
  assetNpsSchema,
  assetNscSchema,
  assetPpfSchema,
  assetRealEstateSchema,
  assetRecurringDepositSchema,
  assetSgbSchema,
  assetSsySchema,
  assetUlipSchema,
  assetVehicleSchema,
} from "@repo/shared/schemas";
import {
  useCryptoAssets,
  useEpfAccounts,
  useFixedDeposits,
  useGoldAssets,
  useLoanLiabilities,
  useNpsAccounts,
  useNscCertificates,
  usePpfAccounts,
  useRealEstate,
  useRecurringDeposits,
  useSgbHoldings,
  useSsyAccounts,
  useUlipPolicies,
  useVehicles,
} from "@/hooks/useAssets";
import { useMoneyFormatter } from "@/components/common/AmountText";
import type { AssetFieldConfig } from "@/components/assets/AssetForm";
import {
  CRYPTO_FIELDS,
  EPF_FIELDS,
  FD_FIELDS,
  GOLD_FIELDS,
  LOAN_FIELDS,
  NPS_FIELDS,
  NSC_FIELDS,
  PPF_FIELDS,
  REAL_ESTATE_FIELDS,
  RECURRING_DEPOSIT_FIELDS,
  SGB_FIELDS,
  SSY_FIELDS,
  ULIP_FIELDS,
  VEHICLE_FIELDS,
} from "@/components/assets/assetFieldConfigs";
import { toFormDefaults } from "@/components/assets/assetFormHelpers";
import { describeAsset, emptyDefaultsFor, type AssetClassKey, type AssetRowView } from "@/lib/assetRows";
import { isoDaysAgo } from "@/lib/transactionSheet";

interface AssetHookLike<Row, Input> {
  data?: Row[];
  isLoading: boolean;
  error: Error | null;
  create: (data: Input) => Promise<Row>;
  update: (args: { id: string; data: Partial<Input> }) => Promise<Row>;
  remove: (id: string) => void;
}

export interface AssetClassState {
  rows: AssetRowView[];
  total: number;
  isLoading: boolean;
  error: Error | null;
  schema: z.ZodType<FieldValues>;
  fields: readonly AssetFieldConfig<FieldValues>[];
  defaultsFor: (id: string | null) => Record<string, unknown>;
  save: (id: string | null, data: FieldValues) => Promise<unknown>;
  remove: (id: string) => void;
}

function bindClass<Row extends { id: string }, Input extends FieldValues>(
  hook: AssetHookLike<Row, Input>,
  describe: (row: Row) => AssetRowView,
  schema: z.ZodType<Input>,
  fields: readonly AssetFieldConfig<FieldValues>[],
  todayIso: string
): AssetClassState {
  const source = hook.data ?? [];
  const rows = source.map(describe);
  return {
    rows,
    total: rows.reduce((sum, row) => sum + row.value, 0),
    isLoading: hook.isLoading,
    error: hook.error,
    schema,
    fields,
    defaultsFor: (id) => {
      const row = id ? source.find((r) => r.id === id) : undefined;
      // DB rows are plain JSON objects; the index signature is only for picking form fields.
      return toFormDefaults(row as unknown as Record<string, unknown> | undefined, fields, emptyDefaultsFor(fields, todayIso));
    },
    // AssetForm has already parsed `data` with this class's schema, so it is an Input.
    save: (id, data) => (id ? hook.update({ id, data: data as Partial<Input> }) : hook.create(data as Input)),
    remove: hook.remove,
  };
}

/** Every asset class bound to its query, row formatter, schema and form fields, so the
 * Assets screen can treat all 14 the same way. */
export function useAssetClasses(): Record<AssetClassKey, AssetClassState> {
  const money = useMoneyFormatter();
  const fd = useFixedDeposits();
  const rd = useRecurringDeposits();
  const ppf = usePpfAccounts();
  const epf = useEpfAccounts();
  const nps = useNpsAccounts();
  const ssy = useSsyAccounts();
  const nsc = useNscCertificates();
  const sgb = useSgbHoldings();
  const gold = useGoldAssets();
  const realEstate = useRealEstate();
  const vehicles = useVehicles();
  const crypto = useCryptoAssets();
  const ulip = useUlipPolicies();
  const loans = useLoanLiabilities();

  const today = new Date();
  const todayIso = isoDaysAgo(0, today);
  return {
      fd: bindClass(fd, (r) => describeAsset.fd(r, money, today), assetFixedDepositSchema, FD_FIELDS, todayIso),
      rd: bindClass(rd, (r) => describeAsset.rd(r, money, today), assetRecurringDepositSchema, RECURRING_DEPOSIT_FIELDS, todayIso),
      ppf: bindClass(ppf, (r) => describeAsset.ppf(r, money), assetPpfSchema, PPF_FIELDS, todayIso),
      epf: bindClass(epf, (r) => describeAsset.epf(r, money), assetEpfSchema, EPF_FIELDS, todayIso),
      nps: bindClass(nps, (r) => describeAsset.nps(r), assetNpsSchema, NPS_FIELDS, todayIso),
      ssy: bindClass(ssy, (r) => describeAsset.ssy(r, money, today), assetSsySchema, SSY_FIELDS, todayIso),
      nsc: bindClass(nsc, (r) => describeAsset.nsc(r, money, today), assetNscSchema, NSC_FIELDS, todayIso),
      sgb: bindClass(sgb, (r) => describeAsset.sgb(r, money, today), assetSgbSchema, SGB_FIELDS, todayIso),
      gold: bindClass(gold, (r) => describeAsset.gold(r, money), assetGoldSchema, GOLD_FIELDS, todayIso),
      realEstate: bindClass(realEstate, (r) => describeAsset.realEstate(r), assetRealEstateSchema, REAL_ESTATE_FIELDS, todayIso),
      vehicles: bindClass(vehicles, (r) => describeAsset.vehicles(r), assetVehicleSchema, VEHICLE_FIELDS, todayIso),
      crypto: bindClass(crypto, (r) => describeAsset.crypto(r), assetCryptoSchema, CRYPTO_FIELDS, todayIso),
      ulip: bindClass(ulip, (r) => describeAsset.ulip(r, money, today), assetUlipSchema, ULIP_FIELDS, todayIso),
      loans: bindClass(loans, (r) => describeAsset.loans(r, money), assetLoanLiabilitySchema, LOAN_FIELDS, todayIso),
  };
}
