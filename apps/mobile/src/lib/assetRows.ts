import type {
  CryptoAsset,
  EpfAsset,
  FixedDeposit,
  GoldAsset,
  LoanLiability,
  NpsAsset,
  NscAsset,
  PpfAsset,
  RealEstateAsset,
  RecurringDepositAsset,
  SgbAsset,
  SsyAsset,
  UlipAsset,
  VehicleAsset,
} from "@repo/shared/types";
import { calculateDaysLeft, calculateSgbMaturityDate, calculateSsyMaturityDate } from "@repo/shared/logic";

export type AssetClassKey =
  | "fd"
  | "rd"
  | "ppf"
  | "epf"
  | "nps"
  | "ssy"
  | "nsc"
  | "sgb"
  | "gold"
  | "realEstate"
  | "vehicles"
  | "crypto"
  | "ulip"
  | "loans";

export interface AssetClassMeta {
  label: string;
  /** Lower-case noun for buttons and sheet titles: "Add fixed deposit". */
  noun: string;
  liability: boolean;
}

/** Display order follows Stitch: deposits first, then retirement, market-linked, physical,
 * and liabilities last. */
export const ASSET_CLASSES: Record<AssetClassKey, AssetClassMeta> = {
  fd: { label: "Fixed deposits", noun: "fixed deposit", liability: false },
  rd: { label: "Recurring deposits", noun: "recurring deposit", liability: false },
  ppf: { label: "PPF", noun: "PPF account", liability: false },
  epf: { label: "EPF", noun: "EPF account", liability: false },
  nps: { label: "NPS", noun: "NPS account", liability: false },
  ssy: { label: "SSY", noun: "SSY account", liability: false },
  nsc: { label: "NSC", noun: "NSC certificate", liability: false },
  sgb: { label: "SGB", noun: "SGB holding", liability: false },
  gold: { label: "Gold", noun: "gold holding", liability: false },
  realEstate: { label: "Real estate", noun: "property", liability: false },
  vehicles: { label: "Vehicles", noun: "vehicle", liability: false },
  crypto: { label: "Crypto", noun: "crypto holding", liability: false },
  ulip: { label: "ULIP", noun: "ULIP policy", liability: false },
  loans: { label: "Loans", noun: "loan", liability: true },
};

export const ASSET_CLASS_ORDER = Object.keys(ASSET_CLASSES) as AssetClassKey[];
export const ASSET_CLASS_COUNT = ASSET_CLASS_ORDER.filter((key) => !ASSET_CLASSES[key].liability).length;

export type AssetFlagTone = "warning" | "success" | "neutral";

export interface AssetRowView {
  id: string;
  title: string;
  detail: string;
  /** The amount this row contributes to net worth (shared calculateNetWorth rules). */
  value: number;
  /** Unrealised gain or loss, when the class has a cost basis; null otherwise. */
  change: number | null;
  flag: { label: string; tone: AssetFlagTone } | null;
}

export type Money = (amount: number) => string;

const MATURING_SOON_DAYS = 30;

/** "••812": the last three characters of an account or policy number. */
export function maskTail(value: string | null | undefined): string {
  const clean = (value ?? "").replace(/\s/g, "");
  if (clean.length === 0) return "";
  return `••${clean.slice(-3)}`;
}

/** "04 Jan" inside the current year, "Jan 2031" otherwise. */
export function formatMaturity(iso: string, today: Date): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  if (date.getFullYear() === today.getFullYear()) {
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function maturityFlag(maturityDate: string): AssetRowView["flag"] {
  const daysLeft = calculateDaysLeft(maturityDate);
  if (daysLeft < 0) return { label: "Matured", tone: "success" };
  if (daysLeft <= MATURING_SOON_DAYS) return { label: "Maturing soon", tone: "warning" };
  return null;
}

function joinParts(parts: Array<string | null | undefined | false>): string {
  return parts.filter((part): part is string => typeof part === "string" && part.length > 0).join(" · ");
}

function titled(base: string, tail: string): string {
  return tail ? `${base} ${tail}` : base;
}

export const describeAsset = {
  fd(fd: FixedDeposit, money: Money, today: Date): AssetRowView {
    return {
      id: fd.id,
      title: fd.bank,
      detail: joinParts([`${fd.rate_pct}% p.a.`, `Matures ${formatMaturity(fd.maturity_date, today)}`]),
      value: fd.withdrawn ? 0 : fd.principal,
      change: fd.withdrawn ? null : fd.maturity_value - fd.principal,
      flag: fd.withdrawn ? { label: "Withdrawn", tone: "neutral" } : maturityFlag(fd.maturity_date),
    };
  },
  rd(rd: RecurringDepositAsset, money: Money, today: Date): AssetRowView {
    return {
      id: rd.id,
      title: rd.bank,
      detail: joinParts([`${money(rd.monthly_installment)}/mo`, `${rd.rate_pct}% p.a.`, `Matures ${formatMaturity(rd.maturity_date, today)}`]),
      value: rd.maturity_value,
      change: null,
      flag: maturityFlag(rd.maturity_date),
    };
  },
  ppf(ppf: PpfAsset, money: Money): AssetRowView {
    return {
      id: ppf.id,
      title: titled("PPF", maskTail(ppf.account_number)),
      detail: joinParts([`${money(ppf.annual_contribution)}/yr`, `Opened ${ppf.opening_date.slice(0, 4)}`]),
      value: ppf.current_balance,
      change: null,
      flag: null,
    };
  },
  epf(epf: EpfAsset, money: Money): AssetRowView {
    return {
      id: epf.id,
      title: epf.employer_name,
      detail: joinParts([`${money(epf.monthly_contribution)}/mo`, epf.uan_number ? `UAN ${maskTail(epf.uan_number)}` : null]),
      value: epf.current_balance,
      change: null,
      flag: null,
    };
  },
  nps(nps: NpsAsset): AssetRowView {
    return {
      id: nps.id,
      title: titled("NPS", nps.tier),
      detail: `PRAN ${maskTail(nps.pran_number)}`,
      value: nps.current_value,
      change: null,
      flag: null,
    };
  },
  ssy(ssy: SsyAsset, _money: Money, today: Date): AssetRowView {
    return {
      id: ssy.id,
      title: titled(ssy.account_holder_name, maskTail(ssy.account_number)),
      detail: `Matures ${formatMaturity(calculateSsyMaturityDate(ssy.opening_date), today)}`,
      value: ssy.current_balance,
      change: null,
      flag: null,
    };
  },
  nsc(nsc: NscAsset, _money: Money, today: Date): AssetRowView {
    return {
      id: nsc.id,
      title: titled("NSC", maskTail(nsc.certificate_number)),
      detail: joinParts([`${nsc.rate_pct}% p.a.`, `Matures ${formatMaturity(nsc.maturity_date, today)}`]),
      value: nsc.purchase_value,
      change: nsc.maturity_value - nsc.purchase_value,
      flag: maturityFlag(nsc.maturity_date),
    };
  },
  sgb(sgb: SgbAsset, money: Money, today: Date): AssetRowView {
    return {
      id: sgb.id,
      title: `SGB ${sgb.issue_date.slice(0, 4)}`,
      detail: joinParts([`${sgb.units_held} g`, `Issued at ${money(sgb.issue_price)}`, `Matures ${formatMaturity(calculateSgbMaturityDate(sgb.issue_date), today)}`]),
      value: sgb.units_held * sgb.rate_per_gram,
      change: sgb.units_held * (sgb.rate_per_gram - sgb.issue_price),
      flag: null,
    };
  },
  gold(gold: GoldAsset, money: Money): AssetRowView {
    const value = gold.grams * gold.rate_per_gram;
    return {
      id: gold.id,
      title: gold.description,
      detail: joinParts([`${gold.grams} g`, `${money(gold.rate_per_gram)}/g`]),
      value,
      change: value - gold.purchase_value,
      flag: null,
    };
  },
  realEstate(property: RealEstateAsset): AssetRowView {
    return {
      id: property.id,
      title: property.description,
      detail: joinParts([property.property_type, property.location]),
      value: property.current_value,
      change: property.current_value - property.purchase_value,
      flag: null,
    };
  },
  vehicles(vehicle: VehicleAsset): AssetRowView {
    return {
      id: vehicle.id,
      title: vehicle.description,
      detail: joinParts([vehicle.vehicle_type, vehicle.registration_number]),
      value: vehicle.current_value,
      change: vehicle.current_value - vehicle.purchase_value,
      flag: null,
    };
  },
  crypto(coin: CryptoAsset): AssetRowView {
    return {
      id: coin.id,
      title: coin.name ? `${coin.name} (${coin.symbol})` : coin.symbol,
      detail: joinParts([`${coin.quantity} ${coin.symbol}`, coin.wallet_or_exchange]),
      value: coin.quantity * coin.current_price,
      change: coin.quantity * (coin.current_price - coin.buy_price),
      flag: null,
    };
  },
  ulip(policy: UlipAsset, money: Money, today: Date): AssetRowView {
    return {
      id: policy.id,
      title: titled(policy.insurer, maskTail(policy.policy_number)),
      detail: joinParts([`${money(policy.premium_amount)} ${policy.premium_frequency.toLowerCase()}`, `Matures ${formatMaturity(policy.maturity_date, today)}`]),
      value: policy.current_fund_value,
      change: null,
      flag: maturityFlag(policy.maturity_date),
    };
  },
  loans(loan: LoanLiability, money: Money): AssetRowView {
    return {
      id: loan.id,
      title: loan.lender,
      detail: joinParts([
        loan.emi ? `EMI ${money(loan.emi)}` : null,
        loan.interest_rate_pct ? `${loan.interest_rate_pct}%` : null,
        loan.months_left ? `${loan.months_left} months left` : null,
      ]),
      value: loan.outstanding,
      change: null,
      flag: null,
    };
  },
};

export interface FormFieldSpec {
  name: string;
  type: "text" | "number" | "date" | "boolean" | "enum";
  options?: readonly string[];
}

/** Blank values for a new record: today for dates, the first option for enums, false for
 * toggles, and undefined for numbers so the field starts empty rather than at 0. */
export function emptyDefaultsFor(fields: readonly FormFieldSpec[], todayIso: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    switch (field.type) {
      case "date":
        result[field.name] = todayIso;
        break;
      case "enum":
        result[field.name] = field.options?.[0];
        break;
      case "boolean":
        result[field.name] = false;
        break;
      case "number":
        result[field.name] = undefined;
        break;
      default:
        result[field.name] = "";
    }
  }
  return result;
}
