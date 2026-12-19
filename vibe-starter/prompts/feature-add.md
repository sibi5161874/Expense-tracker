# prompts/feature-add.md — Add a Feature

Standard workflow for this repo:
1. Confirm free vs Pro in `packages/shared/src/config/tierConfig.ts` (`FEATURE_GATES`).
2. If new feature has UI, draft `docs/features/<name>.md` using `docs/features/_TEMPLATE.md`.
3. If new table needed: add Supabase migration under `supabase/migrations/` with RLS `user_id = auth.uid()` (`RULES.md §1`).
4. Add Zod schema in `packages/shared/src/schemas/` and queries in `packages/shared/src/queries/<domain>/index.ts` (`RULES.md §10`).
5. Implement web UI (`apps/web`) and/or mobile UI (`apps/mobile`) following `DESIGN.md` + `.agents/skills/{ui-design,ui-states,ui-cards,anti-slop}/SKILL.md`.
6. Run `RULES.md §8` verification gates (`shared` test/typecheck, `web` typecheck/lint/build, `mobile` typecheck/test, `verify:rls` if RLS changed).
7. Update `vibe-starter/.agents/_session.md` with what shipped.
