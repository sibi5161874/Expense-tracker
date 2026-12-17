<div align="center">

<img src="apps/mobile/assets/logo.webp" width="120" alt="KashMap logo" />

# KashMap

Privacy-first net worth tracking, built for how Indians actually invest.

[![CI](https://github.com/sibi5161874/Expense-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/sibi5161874/Expense-tracker/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
![Next.js 16](https://img.shields.io/badge/web-Next.js%2016-000000?logo=nextdotjs)
![Expo SDK 57](https://img.shields.io/badge/mobile-Expo%20SDK%2057-000020?logo=expo)
![Supabase](https://img.shields.io/badge/backend-Supabase-3ECF8E?logo=supabase&logoColor=white)

</div>

## What it is

KashMap tracks income, spending, investments and every other asset you own in one place,
then rolls them up into a single net worth figure in INR. It ships as a Next.js web app and
an Expo (React Native) app that share their types, validation schemas, database queries and
business logic through one package, `packages/shared`.

Data is stored in Supabase Postgres, isolated per user by row-level security. Bank and
broker statements are imported from files you download yourself: KashMap never asks for
bank credentials.

## Features

- **Transactions** — income, expenses and transfers across accounts, with categories,
  sub-categories, budgets, recurring transactions and a calendar view.
- **Quick add** — type a line like `spent 450 on lunch` and it pre-fills the right form.
  Parsing runs locally and offline; with your own Groq API key it can also be refined by an
  LLM. Nothing is saved until you submit the form.
- **Investments** — a buy/sell/dividend log rolled up into holdings with weighted-average
  cost, live prices (AMFI for mutual funds, Yahoo Finance for stocks and ETFs), stock
  fundamentals, a portfolio-vs-Nifty-50 benchmark, XIRR, passive-income tracking and
  tax-loss harvesting.
- **13 asset classes plus liabilities** — Fixed Deposits, Recurring Deposits, PPF, NPS,
  SSY, SGB, NSC, Gold, ULIP, Real Estate, Vehicles, EPF and Crypto, each with its own
  maturity or valuation logic, plus Loans/Liabilities netted off in net worth.
- **18 reports plus a combined Overall Report** — cash flow, portfolio, capital gains,
  charges and fees, XIRR, net worth, goals and more. Exported as table-driven PDFs (built
  with `jspdf-autotable`, not page screenshots) or as Excel (web) and CSV (mobile).
- **Statement import** — CSV import for HDFC Bank, SBI, ICICI, Axis, Kotak, IDFC FIRST,
  Zerodha and Upstox. Each institution is tagged `verified`, `partial` or `heuristic` by
  how well its column layout is known, and bank imports are checked against the
  statement's own running balance.
- **Goals, cashbook and insurance** — savings goals with progress tracking, informal
  lending and borrowing with due dates, and insurance policies.
- **Multi-currency** — foreign-currency accounts converted to an INR base.
- **Calculators** — basic, SIP, lumpsum, stock averaging and P&L.
- **Plans** — free, 30-day trial and lifetime tiers via Razorpay, controlled from one config
  file (`packages/shared/src/config/tierConfig.ts`). The paid tier is currently switched
  off (`PAID_TIER_ENABLED = false`).

### Mobile app

The mobile app covers the same features as web, with these differences:

- **Links out to the web app** for payments, AI chat, Google sign-in and live-price
  refresh, to keep the Android build within its 35–40 MB size budget.
- **CSV instead of Excel** for report data export; PDF export works on device.
- **Works offline** — writes to transactions, accounts, categories, every asset class,
  budgets, net-worth snapshots and recurring transactions are queued and survive a cold
  restart, then sync when you reconnect. The two server-computed dashboard aggregates
  (monthly overview and trend) still need a connection.
- **Android extras** — long-press app shortcuts for "Add expense" / "Add income" and a
  2×2 home-screen quick-add widget.

[`MOBILE_ROADMAP.md`](./MOBILE_ROADMAP.md) records what shipped on mobile and how.

## Screenshots

<!--
  Mobile shots come from the Expo web target (`pnpm --filter mobile web`) at a 375×812
  viewport, not a device. Swap them for real Android/iOS captures later.

  All in-app screens show the app's own demo data (Settings → Data, dev builds only),
  loaded into a dedicated test account on a test Supabase project. The account's email
  is replaced with "Demo account" in the web sidebar.
-->

### Web

| Dashboard | Transactions |
| :---: | :---: |
| <img src="docs/screenshots/web/dashboard.png" width="420" alt="KashMap web dashboard: net worth, monthly income and expense, cash-flow chart" /> | <img src="docs/screenshots/web/transactions.png" width="420" alt="KashMap web transactions table with filters and import buttons" /> |
| **Portfolio** | **Reports** |
| <img src="docs/screenshots/web/portfolio.png" width="420" alt="KashMap web portfolio: holdings, P&L and asset-class breakdown" /> | <img src="docs/screenshots/web/reports.png" width="420" alt="KashMap web reports index with the Overall Report" /> |

### Mobile

| Dashboard | Add transaction | Assets |
| :---: | :---: | :---: |
| <img src="docs/screenshots/mobile/dashboard.png" width="220" alt="KashMap mobile dashboard" /> | <img src="docs/screenshots/mobile/add-transaction.png" width="220" alt="KashMap mobile add-transaction sheet" /> | <img src="docs/screenshots/mobile/assets.png" width="220" alt="KashMap mobile assets screen showing fixed deposits" /> |

## Tech stack

| Area | Choice |
| --- | --- |
| Web | Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, shadcn/ui, Recharts |
| Mobile | Expo SDK 57, Expo Router, React Native 0.86, NativeWind |
| Shared | TypeScript, Zod 4 schemas, TanStack Query 5, Supabase query functions |
| Backend | Supabase — Postgres with row-level security, Auth via `@supabase/ssr` |
| Payments | Razorpay (order creation and webhook share one idempotent capture path) |
| Email | Resend (monthly summary) |
| Exports | `jsPDF` + `jspdf-autotable` |
| Tests | Vitest (`packages/shared`, web), Jest (mobile), Playwright (end-to-end) |
| Tooling | pnpm workspaces, Turborepo, GitHub Actions |

## Getting started

### Prerequisites

- Node.js 22.13 or later
- pnpm 11 (`corepack enable` picks up the version pinned in `package.json`)
- A Supabase project

### Install and configure

```bash
git clone https://github.com/sibi5161874/Expense-tracker.git
cd Expense-tracker
pnpm install
```

Copy the keys you need from [`.env.example`](./.env.example) into `apps/web/.env.local`,
and from [`apps/mobile/.env.example`](./apps/mobile/.env.example) into
`apps/mobile/.env.local`. Both apps point at the same Supabase project; at minimum each
needs the project URL and anon key.

Apply the database migrations:

```bash
npx supabase link --project-ref <ref> --password <db password>
npx supabase migration list     # compare local and remote before pushing
npx supabase db push
```

`supabase/migrations/` is the only source of schema truth: change the schema with a new
migration file, never a dashboard edit.

### Run

```bash
pnpm dev                        # every workspace with a dev/start script
pnpm --filter web dev           # web app only, http://localhost:4000
```

```bash
pnpm --filter mobile start      # Expo dev server and QR code
pnpm --filter mobile android    # Android emulator or device
pnpm --filter mobile ios        # iOS simulator (macOS only)
pnpm --filter mobile web        # Expo app in a browser tab
```

### Check

```bash
pnpm typecheck                  # all three workspaces
pnpm lint                       # web
pnpm test                       # packages/shared (Vitest) and mobile (Jest)
pnpm --filter web build         # production build, the authoritative check
pnpm --filter web verify:rls    # cross-user RLS isolation test, against a dedicated test project only
```

## Project structure

```
.
├── apps/
│   ├── web/                # Next.js app: App Router pages, API routes, components, hooks
│   └── mobile/             # Expo Router app: (auth)/ and (app)/ routes, Android widget
├── packages/
│   └── shared/             # Types, Zod schemas, Supabase queries, business logic, tier config
├── supabase/
│   └── migrations/         # Database schema, one file per change
├── e2e/                    # Playwright end-to-end tests
├── scripts/                # RLS verification, asset optimisation and other tooling
└── docs/                   # Supporting docs and README screenshots
```

`packages/shared` exposes each folder as a subpath export (`@repo/shared/queries/*`,
`@repo/shared/logic/*` and so on). A new query module only needs an `index.ts` barrel in
its own folder.

## Contributing

Issues and pull requests are welcome. Before opening a pull request:

1. Read [`RULES.md`](./RULES.md) for the enforced conventions: RLS policy shape,
   `service_role` scoping, tests next to the logic they cover, rate limiting and error
   logging, and the order of verification steps.
2. For web UI work, follow [`UI_SPEC.md`](./UI_SPEC.md) (start with §11, which lists what
   changed).
3. Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm --filter web build`.

## Licence

KashMap is released under the [MIT License](./LICENSE).
