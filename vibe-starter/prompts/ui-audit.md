# Elite UI/UX + Product/R&D Audit Prompt

Use this prompt to run a full or targeted read-only audit of KashMap (web +
mobile) from a senior UI/UX engineer, fintech R&D lead, WCAG 2.2 AA, and
inclusive-design perspective.

```text
Follow .agents/skills/ui-audit/SKILL.md (alongside DESIGN.md, UI_SPEC.md,
CLAUDE.md, MOBILE_ROADMAP.md, vibe-starter/docs/GLOSSARY.md, and
.agents/skills/{ui-design,ui-states,ui-cards,anti-slop}/SKILL.md).

Scope: <full (Phases 0–5) | specific screens/flows/personas>
Environment: <browser/Playwright URL | static-only>

Rules:
1. Strictly READ-ONLY during audit (Phases 0–5). Do NOT edit runtime code,
   business logic, RLS, queries, or API contracts.
2. Every issue must use the exact evidence table format from ui-audit/SKILL.md §0:
   ID | Severity (P0–P3) | Screen | Viewport | Theme | Persona | Repro |
   Evidence (screenshot / px / contrast / file:line) | Rule violated | Fix.
3. Ban vague feedback. Verify Indian money formatting (formatINR), compact L/Cr
   with full value on tap/hover, <=2 decimals, dates (15 Dec 2026), no
   NaN/undefined/Invalid Date, tap targets >=44px mobile / >=40px web,
   contrast >=4.5:1 / >=3:1, and i18n ~35% expansion (hi/ta/ml/te).
4. Walk flows F1–F6 across personas P1–P8 and output audit/00_inventory.md
   through audit/05_fix_plan.md. Stop at Phase 5 for approval before any fixes.
```
