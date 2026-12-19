# .agents/bootstrap.md — Agent Boot Protocol for KashMap

## Phase A — Read the manifest

Read `vibe-starter/.agents/manifest.json`. Note `readingOrder.coreBoot`,
`readingOrder.onDemand`, `uiSkills`, `taskPrompts`, `verification`, and
`constraints`.

## Phase B — Read `coreBoot`, then load `onDemand` for your task

Always read `readingOrder.coreBoot` first:
`AGENTS.md`, `CLAUDE.md`, `RULES.md`, `vibe-starter/docs/GLOSSARY.md`.

Then load only the `onDemand` docs relevant to the task:
- **DB / queries / schemas:** `vibe-starter/docs/DATA_MODEL.md`
- **Architecture / status:** `vibe-starter/docs/ARCHITECTURE.md`, `vibe-starter/docs/STATUS.md`
- **Mobile:** `MOBILE_ROADMAP.md`, `MOBILE_APK_PLAN.md`
- **Any UI work (web or mobile):**
  1. `DESIGN.md` (authoritative tokens, glass, motion)
  2. `.agents/skills/{ui-design,ui-states,ui-cards,anti-slop}/SKILL.md`
  3. Draft/check `docs/features/<name>.md` using `docs/features/_TEMPLATE.md` for new features
  4. Use `vibe-starter/prompts/ui-task.md` for build/refine, or `vibe-starter/prompts/ui-audit.md` + `.agents/skills/ui-audit/SKILL.md` for read-only audits

## Phase C — Read where things left off

Read `vibe-starter/.agents/_session.md`. This tells you the last work done,
the current repo state, and what's next.

## Phase D — Prove understanding (short, no need to stop and wait)

Unlike a from-scratch build, this is a live app — don't gate on approval before
every session. State in a few lines:
1. What you're being asked to do this session.
2. Which `RULES.md` sections / UI skills are relevant to it.
3. Which `vibe-starter/prompts/*.md` or `.agents/skills/*` workflow applies.
4. Anything in `_session.md` that changes your plan.

## Phase E — Work, then update `_session.md`

Before ending the session, update `vibe-starter/.agents/_session.md`:
what you did, what you verified, what's left, any new open question.

## Hard rules

- Never skip reading `RULES.md` because `manifest.json`'s `constraints` field
  looks sufficient — that field is a quick-reference, not the full rule text.
- Never mark a feature done without its `verification` checks in the manifest.
- Never assume mobile lacks a feature without checking `MOBILE_ROADMAP.md` first.
