# DATA_MODEL.md — Entities, Schemas & RLS Model

Authoritative overview of KashMap's data domains. Exact field-level types and
validation rules live in `packages/shared/src/schemas/*.schema.ts`, and Supabase
queries live in `packages/shared/src/queries/<domain>/`.

## Tenancy & RLS Model
- **Single-user-per-account:** Every user-owned table has a `user_id` column
  with Supabase Row-Level Security enforcing `user_id = auth.uid()` (`RULES.md §1`).
- **No multi-tenant orgs:** There are no `org_id` / `team_id` / admin-role tables.
- **No silent `service_role` bypass:** User requests always use the user JWT.

## Core Finance Domains (`packages/shared/src/queries/` & `schemas/`)

| Domain | Schema(s) | Query Folder | Notes |
|---|---|---|---|
| Transactions | `transaction.schema.ts`, `transferAccounts.ts` | `queries/transactions/` | Expenses, income, account-to-account transfers |
| Cashbook | `cashbook.schema.ts`, `contact.schema.ts` | `queries/cashbook/`, `queries/contacts/` | Person-to-person Gave/Got entries, counterparty dedupe |
| Investments & Holdings | `investmentLog.schema.ts`, `holding.schema.ts`, `dividendImport.schema.ts`, `brokerageProfile.schema.ts` | `queries/investmentLog/`, `queries/holdings/`, `queries/brokerageProfile/` | BUY/SELL/dividend logs, live price upserts, XIRR/STCG/LTCG |
| Assets (14 classes) | `assetCrypto`, `assetEpf`, `assetFixedDeposit`, `assetGold`, `assetLoanLiability`, `assetNps`, `assetNsc`, `assetPpf`, `assetRealEstate`, `assetRecurringDeposit`, `assetSgb`, `assetSsy`, `assetUlip`, `assetVehicle` (`.schema.ts`) | `queries/assets/` | Covered by `assetTypesParity.test.ts` |
| Net Worth & Snapshots | `netWorthSnapshot.schema.ts` | `queries/netWorth/`, `queries/netWorthSnapshots/` | Computed net worth + historical snapshots |
| Goals | `goal.schema.ts` | `queries/goals/` | Targets, contributions, `GoalIconPicker` icon |
| Insurance | `insurancePolicy.schema.ts` | `queries/insurance/` | Policy tracking & premiums |
| Budgets & Recurring | `budgetLimit.schema.ts`, `recurringTransaction.schema.ts` | `queries/budgetLimits/`, `queries/recurringTransactions/` | Monthly category limits & recurring rules |
| Config & Profile | `account.schema.ts`, `category.schema.ts`, `userProfile.schema.ts`, `accountDeletion.schema.ts` | `queries/config/`, `queries/profile/` | User accounts, categories, preferences, deletion |
| Payments & Entitlements | `payment.schema.ts` | `queries/payments/` | Razorpay orders/captures; gated via `tierConfig.ts` |

## Mobile Offline Storage
- `apps/mobile` caches core entities locally (including all asset classes,
  budget limits, net-worth snapshots, and recurring transactions) so reads and
  quick-add/mutations survive cold restarts offline and sync idempotently when
  online (`RULES.md §14`).
