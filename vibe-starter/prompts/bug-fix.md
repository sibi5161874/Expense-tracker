# prompts/bug-fix.md — Fix a Bug

1. If it's a bank/broker CSV import bug, inspect `packages/shared/src/logic/institutions.ts`, `columnHeuristics.ts`, `bankStatementImport.ts`, and `brokerImport.ts` (`RULES.md §9`).
2. Reproduce with a failing unit/integration test first (`RULES.md §18`).
3. Check whether the same bug exists elsewhere (e.g., missing `user_id` filter, wrong `formatINR` usage, IST/UTC date shift).
4. Fix the minimum needed; run `RULES.md §8` verification gates (`pnpm --filter web verify:rls` if RLS/query filters changed).
5. Note the fix in `vibe-starter/.agents/_session.md`.
