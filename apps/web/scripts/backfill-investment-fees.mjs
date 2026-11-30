// One-off backfill: sets fees = 0 for any investment_log row where fees is null.
// Safe and idempotent. Defaults to dry-run mode unless --apply is passed.
//
// Usage (from apps/web):
//   node --env-file=.env.local scripts/backfill-investment-fees.mjs           # dry run
//   node --env-file=.env.local scripts/backfill-investment-fees.mjs --apply   # writes to db
//
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APPLY = process.argv.includes('--apply');
const BATCH_SIZE = 200;

if (!URL || !SERVICE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in environment');
  process.exit(1);
}

const admin = createClient(URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log(`Starting investment_log fees backfill (mode: ${APPLY ? 'APPLY' : 'DRY-RUN'})...`);

  // Query rows where fees IS NULL
  const { data: rows, error } = await admin
    .from('investment_log')
    .select('id, user_id, symbol, action, quantity, price, fees, date')
    .is('fees', null);

  if (error) {
    console.error('Failed to query investment_log:', error);
    process.exit(1);
  }

  const count = rows?.length ?? 0;
  console.log(`Found ${count} rows where fees IS NULL.`);

  if (count === 0) {
    console.log('No rows need backfilling. All investment_log entries have non-null fees.');
    return;
  }

  if (!APPLY) {
    console.log('DRY-RUN summary:');
    for (const r of rows.slice(0, 5)) {
      console.log(`  - [${r.id}] ${r.date} ${r.symbol} ${r.action} qty=${r.quantity} price=${r.price}`);
    }
    if (count > 5) {
      console.log(`  ... and ${count - 5} more rows.`);
    }
    console.log('\nRun with --apply to update these rows to fees = 0.');
    return;
  }

  console.log(`Applying updates in batches of ${BATCH_SIZE}...`);
  let updatedCount = 0;

  for (let i = 0; i < count; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const ids = chunk.map((r) => r.id);

    const { error: updateError } = await admin
      .from('investment_log')
      .update({ fees: 0 })
      .in('id', ids);

    if (updateError) {
      console.error(`Error updating batch starting at index ${i}:`, updateError);
      process.exit(1);
    }

    updatedCount += chunk.length;
    console.log(`Updated ${updatedCount}/${count} rows...`);
  }

  console.log(`\nSuccessfully backfilled ${updatedCount} investment_log rows with fees = 0.`);
}

main().catch((err) => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
