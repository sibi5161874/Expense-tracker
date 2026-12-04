import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { enforceRateLimit, enforceImportPreviewLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { getRequestId } from '@/lib/requestId';
import { importFileTooLarge } from '@/lib/importLimits';
import { parseCsv } from '@repo/shared';
import {
  resolveBrokerMapping,
  buildBrokerImportPlan,
  rowsToRecords,
  findBroker,
  type BrokerColumnMapping,
  parseZerodhaTaxPnlAdvanced,
  buildInvestmentDedupKey,
  reconcileTaxPnlAgainstExisting,
  filterTradebookRowsCoveredByTaxPnl,
  type ZerodhaWorkbook,
} from '@repo/shared/logic';
import { getAccounts } from '@repo/shared/queries/config';
import { getInvestmentLogForDedup, createInvestmentLogsBulk, updateInvestmentLog } from '@repo/shared/queries/investmentLog';
import { upsertBrokerageProfile } from '@repo/shared/queries/brokerageProfile';
import { brokerImportSchema } from '@repo/shared/schemas';

const REQUIRED = ['date', 'symbol', 'tradeType', 'quantity', 'price'] as const;

/**
 * Dev-only error-to-string for the broker import route's catch block. A thrown Supabase/Postgrest
 * error isn't an `Error` instance — it's a plain object shaped `{ message, code, details, hint }`
 * — so `String(e)` on it collapses to the useless "[object Object]"; this pulls out its real
 * fields instead.
 */
function describeError(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}`;
  if (e && typeof e === 'object') {
    const obj = e as Record<string, unknown>;
    const parts = ['message', 'code', 'details', 'hint']
      .map((k) => (obj[k] ? `${k}=${obj[k]}` : null))
      .filter((v): v is string => v !== null);
    if (parts.length > 0) return parts.join(' ');
    try {
      return JSON.stringify(obj);
    } catch {
      return Object.prototype.toString.call(obj);
    }
  }
  return String(e);
}

function validateManualMapping(mapping: unknown, headers: string[]): BrokerColumnMapping | null {
  if (!mapping || typeof mapping !== 'object') return null;
  const m = mapping as Record<string, unknown>;
  const has = (v: unknown) => typeof v === 'string' && headers.includes(v);
  if (!REQUIRED.every((f) => has(m[f]))) return null;

  return {
    date: m.date as string,
    symbol: m.symbol as string,
    tradeType: m.tradeType as string,
    quantity: m.quantity as string,
    price: m.price as string,
    exchange: has(m.exchange) ? (m.exchange as string) : undefined,
  };
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  // 500, not 20 — a single large import now commits as many ~200-row chunked requests (see
  // chunkCsv.ts), so this has to bound "how many imports per hour", not "how many requests".
  const limited = await enforceRateLimit(`import:broker:${user.id}`, 500, 60 * 60_000);
  if (limited) return limited;

  const parsed = brokerImportSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing csv text or linked_account_id' }, { status: 400 });
  }
  const body = parsed.data;
  const rawCsv = body.csv ?? '';
  if (rawCsv && importFileTooLarge(Buffer.byteLength(rawCsv, 'utf8'))) {
    return NextResponse.json({ error: 'File is too large — the max import size is 10MB.' }, { status: 413 });
  }
  const commit: boolean = body.commit === true;
  // Counted on the preview only (see IMPORT_PREVIEWS_PER_HOUR): the commit batches that follow are
  // many requests per import and stay under this route's 500/hour cap above.
  if (!commit) {
    const previewLimited = await enforceImportPreviewLimit('broker', user.id);
    if (previewLimited) return previewLimited;
  }
  const brokerId: string | undefined = body.broker;
  const matchedBroker = brokerId ? findBroker(brokerId) : undefined;
  const brokerLabel = matchedBroker?.label ?? brokerId ?? 'broker';

  try {
    // ------------------------------------------------------------------------
    // Multi-sheet Zerodha Tax P&L (Advanced) Import Flow
    // ------------------------------------------------------------------------
    const workbookData = body.workbook as ZerodhaWorkbook | undefined;
    const sheetNames = workbookData?.sheets ? Object.keys(workbookData.sheets) : [];
    const hasTradewiseExits = sheetNames.some(
      (s) =>
        /tradewise\s*exits/i.test(s) ||
        (/equity\s*(and|&)\s*non\s*equity/i.test(s) &&
          sheetNames.some((other) => /other\s*debits|dividend/i.test(other)))
    );

    if (workbookData && hasTradewiseExits) {
      const brokerAccountId = body.broker_account_id ?? body.linked_account_id;
      const settlementAccountId = body.settlement_account_id ?? body.broker_account_id ?? body.linked_account_id;

      if (!brokerAccountId || !settlementAccountId) {
        return NextResponse.json(
          { error: 'Both broker/demat account and dividend settlement bank account are required' },
          { status: 400 }
        );
      }

      const [accounts, existing] = await Promise.all([
        getAccounts(supabase, user.id),
        getInvestmentLogForDedup(supabase, user.id),
      ]);

      const validAccountIds = new Set((accounts ?? []).map((a) => a.id));
      if (!validAccountIds.has(brokerAccountId) || !validAccountIds.has(settlementAccountId)) {
        return NextResponse.json({ error: 'Selected account not found' }, { status: 400 });
      }

      // Exclude unenriched Tradebook SELL rows (`fees === 0` and not from `broker_tax_pnl`)
      // from exact-key dedup so Tax P&L can enrich their fees instead of skipping them.
      const existingKeys = (existing ?? [])
        .filter((i) => !(i.action === 'SELL' && i.fees_source !== 'broker_tax_pnl' && Number(i.fees) === 0))
        .map((i) =>
          buildInvestmentDedupKey({
            action: i.action,
            symbol: i.symbol,
            description: i.description ?? undefined,
            date: i.date,
            quantity: Number(i.quantity),
            price: Number(i.price),
            fees: Number(i.fees),
            account_id: i.account_id ?? i.linked_account_id,
          })
        );

      const result = parseZerodhaTaxPnlAdvanced(
        workbookData,
        { brokerAccountId, settlementAccountId },
        existingKeys
      );

      const reconciled = reconcileTaxPnlAgainstExisting(
        result.validRows,
        existing ?? [],
        brokerAccountId
      );

      let committed = 0;
      if (commit && (reconciled.rowsToInsert.length > 0 || reconciled.updates.length > 0)) {
        if (reconciled.rowsToInsert.length > 0) {
          const inserted = await createInvestmentLogsBulk(supabase, user.id, reconciled.rowsToInsert);
          committed += inserted.length;
        }
        for (const u of reconciled.updates) {
          await updateInvestmentLog(supabase, user.id, u.id, u.patch);
          committed++;
        }

        // Persist linkage in brokerage_profiles
        try {
          await upsertBrokerageProfile(supabase, user.id, {
            broker_name: 'ZERODHA',
            client_id: body.client_id ?? null,
            broker_account_id: brokerAccountId,
            settlement_account_id: settlementAccountId,
          });
        } catch {
          // Non-blocking for trade persistence
        }
      }

      const finalDuplicateCount = result.duplicateCount + reconciled.duplicateCountDelta;
      return NextResponse.json({
        broker: 'Zerodha Tax P&L (Advanced)',
        institutionConfidence: 'exact',
        isTaxPnl: true,
        totalDataRows:
          reconciled.rowsToInsert.length +
          reconciled.updates.length +
          finalDuplicateCount +
          result.errors.length,
        validCount: reconciled.rowsToInsert.length,
        enrichedCount: reconciled.updates.length,
        duplicateCount: finalDuplicateCount,
        errors: result.errors,
        preview: reconciled.rowsToInsert.slice(0, 10),
        committed,
        dateRange: result.dateRange,
        summary: result.summary,
        taxPnlReconciliation: result.reconciliation,
      });
    }

    // ------------------------------------------------------------------------
    // Standard Single-Sheet CSV / Spreadsheet Tradebook Flow
    // ------------------------------------------------------------------------
    if (!rawCsv) {
      return NextResponse.json({ error: 'Missing CSV or spreadsheet data' }, { status: 400 });
    }
    const rows = parseCsv(rawCsv);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'File is empty' }, { status: 400 });
    }
    const headers = rows[0]!.map((h) => h.trim());

    const manual = validateManualMapping(body.mapping, headers);
    const auto = manual ? null : resolveBrokerMapping(headers, brokerId);
    const mapping = manual ?? auto?.mapping ?? null;

    if (!mapping) {
      return NextResponse.json(
        {
          needsMapping: true,
          headers,
          unresolved: auto?.unresolved ?? [],
          error: "Couldn't work out which columns to use — please map them below.",
        },
        { status: 422 }
      );
    }

    const linkedAccountId = body.linked_account_id ?? body.broker_account_id;
    if (!linkedAccountId) {
      return NextResponse.json({ error: 'Missing linked_account_id' }, { status: 400 });
    }

    const [accounts, existing] = await Promise.all([
      getAccounts(supabase, user.id),
      getInvestmentLogForDedup(supabase, user.id),
    ]);
    if (!(accounts ?? []).some((a) => a.id === linkedAccountId)) {
      return NextResponse.json({ error: 'Selected account not found' }, { status: 400 });
    }
    const existingKeys = (existing ?? []).map((i) => `${i.date}|${i.symbol}|${Number(i.quantity)}|${Number(i.price)}`);

    const records = rowsToRecords(rows, headers);
    const { errors, validRows, duplicateCount } = buildBrokerImportPlan(
      mapping,
      records,
      linkedAccountId,
      existingKeys,
      brokerLabel
    );

    const { rowsToInsert: filteredRows, coveredDuplicateCount } = filterTradebookRowsCoveredByTaxPnl(
      validRows,
      existing ?? [],
      linkedAccountId
    );
    const finalDuplicateCount = duplicateCount + coveredDuplicateCount;

    let committed = 0;
    if (commit && filteredRows.length > 0) {
      const inserted = await createInvestmentLogsBulk(supabase, user.id, filteredRows);
      committed = inserted.length;
    }

    return NextResponse.json({
      broker: brokerLabel,
      mappingSource: manual ? 'manual' : (auto?.source ?? 'heuristic'),
      institutionConfidence: matchedBroker?.confidence ?? null,
      mapping,
      headers,
      totalDataRows: records.length,
      validCount: filteredRows.length,
      duplicateCount: finalDuplicateCount,
      errors,
      preview: filteredRows.slice(0, 10),
      committed,
    });
  } catch (e) {
    logError('import.broker', e, { userId: user.id, requestId: getRequestId(req) });
    // Surfaced to the client (not just server logs) while this import path is still being
    // hardened against real-world broker exports — it's Postgres/Zod error shape (column/table
    // names, constraint names), not user data, so it's safe to show the signed-in user directly.
    const detail = describeError(e).slice(0, 300);
    return NextResponse.json(
      { error: 'Import failed, please try again.', ...(detail ? { detail } : {}) },
      { status: 500 }
    );
  }
}
