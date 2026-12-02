# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Indian retail investors, salaried professionals, and households consolidating day-to-day cashflow, bank accounts, liabilities, and multi-class investments into a single daily review workspace.

## Product Purpose

KashMap (`apps/web`) provides privacy-first personal finance, expense tracking, and consolidated net-worth analytics tailored to Indian asset classes, tax rules, and financial reporting workflows.

## Positioning

- **Built for Indian wealth structures**: natively tracks 13 asset classes (equities, direct mutual fund folios, SGBs, physical gold, real estate, EPF, PPF, NPS, SSY, ULIP, FDs, RDs, NSC, vehicles, crypto) alongside liabilities and cashbook counterparties.
- **Import-first workflows**: reconciles CAS PDFs, bank statements, and Zerodha/Groww/CAMS/KFintech broker Excel/CSV exports with deterministic balance and duplicate checks.
- **Zero-credential posture**: no bank password scraping; supports local-first / user-controlled storage, optional BYO-key Groq AI assistant, and 16+ CA-ready reports exportable to Excel and table-driven PDF (`jsPDF`).

## Operating Context

- **Persuade surfaces**: Landing (`/`), `/features`, `/how-it-works`, `/reports-overview`, `/pricing`, `/donate`, and `(auth)` (`/login`, `/signup`, `/forgot-password`, `/reset-password`).
- **Operate surfaces**: Authenticated workspace under `/(app)` — `/dashboard`, `/transactions`, `/investments`, `/portfolio`, `/assets`, `/goals`, `/cashbook`, `/calculators`, `/insurance`, `/reports` (and `/reports/overall`, `/reports/[reportSlug]`), `/config`, `/settings`.
- **Sibling app**: `apps/mobile` (Expo Router) shares `packages/shared` logic/schemas and is explicitly **out of scope** for this web redesign.

## Capabilities and Constraints

- **Stack**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5 strict, Tailwind CSS v4, `@base-ui/react`, `@radix-ui/react-*`, `framer-motion ^12`, `lucide-react`, `recharts`, `sonner`, `react-hook-form`, `zod`, Supabase Auth/DB, Razorpay Checkout.
- **Entitlements & billing**: `PAID_TIER_ENABLED` in `packages/shared/src/config/tierConfig.ts` is the single source of truth (`false` pre-launch; Free → 30-day Trial → ₹850 one-time Lifetime Pro).
- **PDF rule**: Reports export via `jsPDF` + `jspdf-autotable` only (never DOM screenshot / `html2canvas`).
- **No fabricated claims**: Pricing, limits, report counts, and asset classes come strictly from `packages/shared/src/config/tierConfig.ts` and `reportsRegistry.ts`.

## Brand Commitments

- **Name & Tagline**: KashMap — *"Privacy-first net worth tracking, built for how Indians actually invest."*
- **Visual Authority**: [DESIGN.md](../../DESIGN.md) locks Warm Paper White (`#F8F9FA`) / AMOLED True-Black (`#000000`), Brand Green (`#15803D` / `#22C55E`), secondary purple (`#8E24AA` / `#9C27B0`), `Inter` + `Newsreader` + `Geist Mono` (`tabular-nums`), and flat cards with liquid-glass floating surfaces.

## Product Principles

1. **Clarity before ornament**: Daily financial numbers (`tabular-nums`) and states must read instantly without visual noise.
2. **Tactile precision**: Hover, press, loading, and confirmation feedback should feel crisp, honest, and interruptible.
3. **Earn trust with specifics**: Real Indian financial instruments, real calculations, and verifiable exports—never hype copy.
4. **Preserve accessibility & testability**: Keyboard navigation (`Ctrl+K`, `Ctrl+B`), `prefers-reduced-motion`, and existing `data-slot`/`aria-label` contracts remain intact.
