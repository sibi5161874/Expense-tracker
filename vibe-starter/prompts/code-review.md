# prompts/code-review.md — Review Against RULES.md

Check the diff against `RULES.md` (cite section numbers, not vague style opinions):
1. `§1` / `§10` — RLS present (`user_id = auth.uid()`) and tested for any new/changed table.
2. `§2` — `service_role` only where rules explicitly allow it (webhooks/cron).
3. `§5` — Entitlement checks server-side, reading `tierConfig.ts`, never hardcoded in components.
4. `§6` — Zod validation, `requestId` error logging, rate limiting on public/external endpoints.
5. `§8` — `pnpm typecheck`, `lint`, `build`, and tests pass.
6. `§9` — Import confidence tiers & self-reconciliation respected if touching import code.
7. `§11` / `§13` — IST/UTC date safety, `DESIGN.md` tokens, 5 UI states (`null` vs `[]`), anti-slop bans.
8. `§19` — `applyPaymentCapture.ts` idempotency if touching payments.
