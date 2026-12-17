-- Crypto became an asset class after net_worth_snapshots was created, and
-- buildSnapshotFromBreakdown (packages/shared/src/logic/netWorth.ts) started sending
-- crypto_total with every snapshot. The column never existed, so PostgREST rejected every
-- "Take snapshot" with PGRST204 on web and mobile.
--
-- The archive table gets the same column in the same position: archive_old_records moves
-- rows with a positional `insert ... select *`, so both tables must keep identical column order.

alter table public.net_worth_snapshots
  add column if not exists crypto_total numeric(14,2) not null default 0;

alter table public.net_worth_snapshots_archive
  add column if not exists crypto_total numeric(14,2) not null default 0;
