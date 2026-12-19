# Elite UI/UX + Product/R&D Audit Prompt

Use this prompt to run a **batched, read-only** audit of KashMap (web + mobile).
Always run **one flow or screen group per session** (do NOT audit all 45+ routes
in a single pass — batching keeps findings deep and evidence-backed).

Recommended batches:
- **Batch 1 (Core Daily — `F2`):** `/dashboard`, Quick-Add (`quick-add` / `UniversalQuickAddSheet`), `/transactions`, `/transactions/date/[date]`, `/cashbook`
- **Batch 2 (Wealth & Assets — `F3`):** `/portfolio`, `/portfolio/[symbol]`, `/investments`, `/assets` (13+ classes), `/goals`, `/insurance`, bank/broker import
- **Batch 3 (Reports, AI & Settings — `F4`/`F5`/`F6`):** `/reports`, `/reports/overall`, `/reports/[reportSlug]`, `/calculators`, `/settings`, Orbling AI chat
- **Batch 4 (Public & Auth):** `/`, `/features`, `/how-it-works`, `/pricing`, `/login`, `/signup`, `/mobile-checkout`

```text
Follow .agents/skills/ui-audit/SKILL.md (alongside DESIGN.md, UI_SPEC.md,
CLAUDE.md, RULES.md, MOBILE_ROADMAP.md, vibe-starter/docs/GLOSSARY.md, and
.agents/skills/{ui-design,ui-states,ui-cards,anti-slop}/SKILL.md).

Batch / Scope: <Batch 1..4 | specific flow F1-F6 | specific screens>
Environment: <browser/Playwright URL | static-only>

Rules:
1. Strictly READ-ONLY during audit (Phases 0–5). Do NOT edit runtime code,
   business logic, RLS, queries, or API contracts.
2. Every issue must use the exact evidence table format from ui-audit/SKILL.md §0:
   ID | Severity (P0–P3) | Screen | Viewport | Theme | Persona | Repro |
   Evidence (screenshot / px / contrast / file:line) | Rule violated | Fix.
3. Verify Indian money formatting (formatINR), compact L/Cr with full value on
   tap/hover, <=2 decimals, dates (15 Dec 2026), no NaN/undefined/Invalid Date,
   IST vs UTC date-boundary safety (RULES.md §11), offline cold-restart queue
   idempotency (RULES.md §14), 1,000-row scroll performance (RULES.md §15),
   tap targets >=44px mobile / >=40px web, contrast >=4.5:1 / >=3:1, and i18n
   ~35% expansion (hi/ta/ml/te).
4. Walk relevant flows across personas P1–P8 and output audit/00_inventory.md
   through audit/05_fix_plan.md. Stop at Phase 5 for approval before any fixes.
```
