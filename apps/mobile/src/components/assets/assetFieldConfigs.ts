/** Field configs for AssetForm, one per asset sub-type — kept separate from the screen
 * so the screen component itself stays small per RULES.md §12. */

export const FD_FIELDS = [
  { name: "bank", label: "Bank", type: "text" },
  { name: "principal", label: "Principal", type: "number" },
  { name: "maturity_value", label: "Maturity value", type: "number" },
  { name: "maturity_date", label: "Maturity date", type: "date" },
  { name: "rate_pct", label: "Interest rate (%)", type: "number" },
  { name: "withdrawn", label: "Withdrawn", type: "boolean" },
] as const;

export const GOLD_FIELDS = [
  { name: "description", label: "Description", type: "text" },
  { name: "grams", label: "Grams", type: "number" },
  { name: "rate_per_gram", label: "Rate per gram (₹)", type: "number" },
  { name: "purchase_value", label: "Purchase value", type: "number" },
] as const;

export const LOAN_FIELDS = [
  { name: "lender", label: "Lender", type: "text" },
  { name: "outstanding", label: "Outstanding", type: "number" },
  { name: "emi", label: "EMI", type: "number", optional: true },
  { name: "interest_rate_pct", label: "Interest rate (%)", type: "number", optional: true },
  { name: "months_left", label: "Months left", type: "number", optional: true },
  { name: "notes", label: "Notes", type: "text", optional: true },
] as const;

export const EPF_FIELDS = [
  { name: "employer_name", label: "Employer name", type: "text" },
  { name: "current_balance", label: "Current balance", type: "number" },
  { name: "monthly_contribution", label: "Monthly contribution", type: "number" },
  { name: "uan_number", label: "UAN number", type: "text", optional: true },
] as const;

export const NPS_FIELDS = [
  { name: "pran_number", label: "PRAN number", type: "text" },
  { name: "current_value", label: "Current value", type: "number" },
  { name: "tier", label: "Tier", type: "enum", options: ["Tier I", "Tier II"] },
] as const;

export const SSY_FIELDS = [
  { name: "account_holder_name", label: "Account holder name", type: "text" },
  { name: "account_number", label: "Account number", type: "text" },
  { name: "current_balance", label: "Current balance", type: "number" },
  { name: "opening_date", label: "Opening date", type: "date" },
] as const;

export const SGB_FIELDS = [
  { name: "units_held", label: "Units held", type: "number" },
  { name: "issue_price", label: "Issue price", type: "number" },
  { name: "issue_date", label: "Issue date", type: "date" },
  { name: "rate_per_gram", label: "Rate per gram (₹)", type: "number" },
] as const;

export const ULIP_FIELDS = [
  { name: "insurer", label: "Insurer", type: "text" },
  { name: "policy_number", label: "Policy number", type: "text" },
  { name: "sum_assured", label: "Sum assured", type: "number" },
  { name: "current_fund_value", label: "Current fund value", type: "number" },
  { name: "premium_amount", label: "Premium amount", type: "number" },
  {
    name: "premium_frequency",
    label: "Premium frequency",
    type: "enum",
    options: ["Monthly", "Quarterly", "Half-Yearly", "Yearly"],
  },
  { name: "maturity_date", label: "Maturity date", type: "date" },
] as const;

export const REAL_ESTATE_FIELDS = [
  { name: "description", label: "Description", type: "text" },
  { name: "property_type", label: "Property type", type: "enum", options: ["Residential", "Commercial", "Land", "Other"] },
  { name: "location", label: "Location", type: "text", optional: true },
  { name: "purchase_value", label: "Purchase value", type: "number" },
  { name: "current_value", label: "Current value", type: "number" },
  { name: "purchase_date", label: "Purchase date", type: "date" },
] as const;

export const PPF_FIELDS = [
  { name: "account_number", label: "Account number", type: "text" },
  { name: "current_balance", label: "Current balance", type: "number" },
  { name: "annual_contribution", label: "Annual contribution", type: "number" },
  { name: "opening_date", label: "Opening date", type: "date" },
] as const;

export const RECURRING_DEPOSIT_FIELDS = [
  { name: "bank", label: "Bank", type: "text" },
  { name: "monthly_installment", label: "Monthly installment", type: "number" },
  { name: "rate_pct", label: "Interest rate (%)", type: "number" },
  { name: "start_date", label: "Start date", type: "date" },
  { name: "maturity_date", label: "Maturity date", type: "date" },
  { name: "maturity_value", label: "Maturity value", type: "number" },
] as const;

export const NSC_FIELDS = [
  { name: "certificate_number", label: "Certificate number", type: "text" },
  { name: "purchase_value", label: "Purchase value", type: "number" },
  { name: "maturity_value", label: "Maturity value", type: "number" },
  { name: "rate_pct", label: "Interest rate (%)", type: "number" },
  { name: "purchase_date", label: "Purchase date", type: "date" },
  { name: "maturity_date", label: "Maturity date", type: "date" },
] as const;

export const VEHICLE_FIELDS = [
  { name: "description", label: "Description", type: "text" },
  { name: "vehicle_type", label: "Vehicle type", type: "enum", options: ["Car", "Two Wheeler", "Commercial", "Other"] },
  { name: "registration_number", label: "Registration number", type: "text", optional: true },
  { name: "purchase_value", label: "Purchase value", type: "number" },
  { name: "current_value", label: "Current value", type: "number" },
  { name: "purchase_date", label: "Purchase date", type: "date" },
] as const;

export const CRYPTO_FIELDS = [
  { name: "symbol", label: "Symbol (e.g. BTC, ETH)", type: "text" },
  { name: "name", label: "Coin name", type: "text", optional: true },
  { name: "quantity", label: "Quantity", type: "number" },
  { name: "buy_price", label: "Buy price (per coin)", type: "number" },
  { name: "current_price", label: "Current price (per coin)", type: "number" },
  { name: "wallet_or_exchange", label: "Wallet / exchange", type: "text", optional: true },
  { name: "purchase_date", label: "Purchase date", type: "date" },
  { name: "notes", label: "Notes", type: "text", optional: true },
] as const;

