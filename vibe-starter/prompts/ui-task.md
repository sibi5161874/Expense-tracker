# UI Task Prompt (4-Layer UI Stack + Anti-Slop)

Use this prompt when building, refining, or auditing any KashMap UI screen,
component, card, form, chart, or modal (web or mobile).

```text
Use these skills in order: .agents/skills/ui-design/SKILL.md,
.agents/skills/ui-states/SKILL.md, .agents/skills/ui-cards/SKILL.md,
.agents/skills/anti-slop/SKILL.md, plus DESIGN.md tokens.
If this is a new feature, first draft/check docs/features/<name>.md
using docs/features/_TEMPLATE.md.

Task: <screen/component + route/file>
Mode: build | refine | audit
Core user job (1 sentence): <...>
Card vs row choice (if applicable): <card | row | table | mixed>
Fastest escape hatch: <...>
Target happy path (≤ N clicks): <...>

Do:
1. Reuse existing KashMap primitives/patterns.
2. ui-design: conventions → shortest flow → minimum viable design →
   Gestalt grouping → generous spacing → tokens/typography → hierarchy →
   split-road edge cases → inclusive/formatting checks.
3. ui-states: design all five states (loading, empty, error, overflow,
   loaded) — loading first; explicit null vs [] vs error; skeleton matches
   final layout; anti-blink timing; form submit lock + keep input on failure;
   accessible validation (blur/submit, icon+text+color, clear when fixed);
   defensive formatting (Indian money, dates, percent, plurals, missing
   fields); min-w-0 / flexShrink for ellipsis; optimistic only for low-risk
   reversible actions.
4. ui-cards (if card/grid): card vs row choice; isolated meaning; elevation
   matches interactivity; padding ≥ radius, nested radii clamped, gutter ≥ 2×
   padding; equal heights; titles clamp; CTAs align (subgrid for pricing);
   truthful fallbacks for missing media/price/date; no nested <button> in <a>;
   a11y labels; tap targets; focus rings; trust microcopy next to money CTAs
   (one-time vs subscription honest, from tierConfig.ts).
5. anti-slop: run the 21-pattern + 8-copy-tell checklist (no em dash in UI
   copy, no uppercase eyebrows, no purple gradients, no glass on static cards,
   no "✨" sparkles on AI features, no fake stats/testimonials, no emoji
   icons).
6. Use realistic Indian finance data (long names, ₹1,00,000.59, 1.23 L,
   dates, long symbols/UPI IDs).
7. Self-check against each skill's checklist (ui-design §10, ui-states §7,
   ui-cards §7, anti-slop checklist); list any remaining issues.

If Mode = audit: output the evidence tables from each skill's audit section
only, no code edits.
If Mode = build/refine: implement, run typecheck/lint/build, show changed files
and the rule that justified each change.
```
