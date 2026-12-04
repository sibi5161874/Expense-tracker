import { investmentLogSchema, type InvestmentLogInput } from '../schemas/investmentLog.schema';
import { parseAmount, createDedupChecker, type ImportPlan, type ImportRowError, type ImportRecord } from './csvImport';
import { parseBankDate } from './bankStatementImport';
import { detectBrokerMapping } from './columnHeuristics';
import { BROKERS, findBroker } from './institutions';
import {
  findHeaderRow,
  normalizeHeaders,
  detectPriceFormat,
  parseDate,
} from './csvParserHelpers';

export { BROKERS, findBroker };

export interface ParsedTrade {
  symbol: string;
  action: 'BUY' | 'SELL';
  quantity: number;
  perSharePrice: number;
  totalAmount: number;
  date: string;
  fees: number;
  exchange?: string;
}

/**
 * Broker tradebook import — mirrors the bank statement importer: columns are
 * resolved to a mapping first (exact match → semantic detection → user-confirmed
 * manual mapping), then a single per-broker-agnostic parser reads the rows.
 *
 * Supporting a new broker is a registry entry, not new parsing code.
 */
export interface BrokerColumnMapping {
  date: string;
  symbol: string;
  tradeType: string;
  quantity: string;
  price: string;
  /** Optional — falls back to a sensible default when the export omits it. */
  exchange?: string;
}

export interface BrokerMappingResolution {
  mapping: BrokerColumnMapping | null;
  unresolved: string[];
  source: 'exact' | 'heuristic' | 'manual';
}

export function matchesKnownBrokerColumns(headers: string[], brokerId: string): boolean {
  const broker = findBroker(brokerId);
  if (!broker?.columns) return false;
  if (headers.length !== broker.columns.length) return false;
  const actual = new Set(headers.map((h) => h.trim().toLowerCase()));
  return broker.columns.every((c) => actual.has(c.toLowerCase()));
}

export function resolveBrokerMapping(headers: string[], brokerId?: string): BrokerMappingResolution {
  const detected = detectBrokerMapping(headers);
  const usedExact = !!brokerId && matchesKnownBrokerColumns(headers, brokerId);

  if (detected.unresolved.length > 0) {
    return { mapping: null, unresolved: detected.unresolved, source: usedExact ? 'exact' : 'heuristic' };
  }

  return {
    mapping: detected.mapping as unknown as BrokerColumnMapping,
    unresolved: [],
    source: usedExact ? 'exact' : 'heuristic',
  };
}

export function detectBrokerFormat(headers: string[]): string | null {
  return BROKERS.find((b) => b.columns && matchesKnownBrokerColumns(headers, b.id))?.id ?? null;
}

function readField(record: Record<string, string>, column: string | undefined): string {
  if (!column) return '';
  const direct = record[column];
  if (direct !== undefined) return direct;
  const wanted = column.trim().toLowerCase();
  const hit = Object.keys(record).find((k) => k.trim().toLowerCase() === wanted);
  return hit ? (record[hit] ?? '') : '';
}

/**
 * Brokers spell buy/sell inconsistently — Zerodha uses buy/sell, Upstox BUY/SELL,
 * some exports use B/S, and CAS-style statements use Purchase/Redemption.
 * Also handles statuses like "Executed", "Completed", "Buy Executed", etc.
 * Any casing (small letters, ALL CAPS, Capitalized) and compound phrases are parsed flexibly.
 */
export function normalizeTradeType(raw: string, record?: Record<string, string>): 'BUY' | 'SELL' | null {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value) return null;

  // 1. Direct exact tokens (handles any casing, leading/trailing whitespace)
  if (/^(buy|b|purchase|purchased|bought|subscription|sip|received|credit|cr|long)$/.test(value)) {
    return 'BUY';
  }
  if (/^(sell|s|sale|sold|redemption|redeem|outward|debit|dr|short)$/.test(value)) {
    return 'SELL';
  }

  // 2. Substring & compound tokens (e.g. "BUY - EXECUTED", "EXECUTED (BUY)", "BUY EXECUTED", "DELIVERY BUY", "SELL EXECUTED")
  if (/\b(buy|bought|purchase|subscription|sip)\b/.test(value)) {
    return 'BUY';
  }
  if (/\b(sell|sold|sale|redemption|redeem)\b/.test(value)) {
    return 'SELL';
  }

  // 3. Status terms (e.g. "Executed", "Complete", "Completed", "Filled", "Traded", "Success")
  if (/^(executed|complete|completed|filled|traded|success|successful|done|ok)$/.test(value)) {
    // If the full record is available, check other columns for trade direction
    if (record) {
      for (const [col, val] of Object.entries(record)) {
        const colNorm = col.trim().toLowerCase();
        // Skip status column itself and standard numerical/date columns
        if (
          colNorm.includes('status') ||
          colNorm === 'date' ||
          colNorm === 'symbol' ||
          colNorm === 'price' ||
          colNorm === 'quantity'
        ) {
          continue;
        }
        const valNorm = (val ?? '').trim().toLowerCase();
        if (/\b(buy|bought|purchase|subscription|sip)\b/.test(valNorm)) {
          return 'BUY';
        }
        if (/\b(sell|sold|sale|redemption|redeem)\b/.test(valNorm)) {
          return 'SELL';
        }
      }
    }
    // If no other column specifies sell, an executed trade entry in an orderbook is an execution (default BUY)
    return 'BUY';
  }

  return null;
}

/**
 * Validates and dedups a broker tradebook into `investment_log` rows.
 *
 * Every row is attributed to one linked account chosen before upload (tradebooks
 * don't name a demat account), and defaults to asset type "Stock" — no broker's
 * tradebook reliably distinguishes ETFs from equity delivery. Brokerage and
 * charges live in a separate contract note/P&L statement, so fees default to 0
 * rather than being invented.
 */
export function buildBrokerImportPlan(
  mapping: BrokerColumnMapping,
  records: ImportRecord[],
  linkedAccountId: string,
  existingKeys: string[],
  brokerLabel = 'broker'
): ImportPlan<InvestmentLogInput> {
  const errors: ImportRowError[] = [];
  const validRows: InvestmentLogInput[] = [];
  let duplicateCount = 0;
  const isDuplicate = createDedupChecker(existingKeys);

  for (const { row, record } of records) {
    const rawDate = readField(record, mapping.date);
    const date = parseBankDate(rawDate);
    if (!date) {
      errors.push({ row, reason: `Invalid or unrecognized trade date "${rawDate}"` });
      continue;
    }

    const symbol = readField(record, mapping.symbol).trim();
    if (!symbol) {
      errors.push({ row, reason: 'Symbol is required' });
      continue;
    }

    const rawTradeType = readField(record, mapping.tradeType);
    const action = normalizeTradeType(rawTradeType, record);
    if (!action) {
      errors.push({
        row,
        reason: `Unrecognized trade type "${rawTradeType}". Expected BUY or SELL (e.g. Buy, Sell, Purchase, Executed)`,
      });
      continue;
    }

    const rawQuantity = readField(record, mapping.quantity);
    const rawPrice = readField(record, mapping.price);
    const quantity = parseAmount(rawQuantity);
    const price = parseAmount(rawPrice);
    if (quantity === null || quantity < 0) {
      errors.push({ row, reason: `Invalid Quantity "${rawQuantity}"` });
      continue;
    }
    if (price === null || price < 0) {
      errors.push({ row, reason: `Invalid Price "${rawPrice}"` });
      continue;
    }

    // Exchange is missing from several exports (mutual-fund CAS statements have
    // no exchange at all) — default rather than reject an otherwise valid trade.
    const exchange = readField(record, mapping.exchange).trim() || 'NSE';

    const parsed = investmentLogSchema.safeParse({
      date,
      symbol,
      exchange,
      action,
      quantity,
      price,
      fees: 0,
      linked_account_id: linkedAccountId,
      asset_type: 'Stock',
      notes: `Imported from ${brokerLabel}`,
    });
    if (!parsed.success) {
      errors.push({ row, reason: parsed.error.issues[0]?.message ?? 'Validation failed' });
      continue;
    }

    const key = `${date}|${symbol}|${quantity}|${price}`;
    if (isDuplicate(key)) {
      duplicateCount++;
      continue;
    }

    validRows.push(parsed.data);
  }

  return { errors, validRows, duplicateCount };
}

/**
 * Parses raw CSV/spreadsheet rows from any Indian broker file with metadata
 * detection and Zerodha (per-share) vs Groww (total) automatic price resolution.
 */
export function parseBrokerFile(rawRows: string[][]): {
  trades: ParsedTrade[];
  meta: { headerIndex: number; priceFormat: 'per_share' | 'total'; skipped: number };
  errors: string[];
} {
  const headerIndex = findHeaderRow(rawRows, 'broker');
  if (headerIndex === -1) {
    return {
      trades: [],
      meta: { headerIndex: -1, priceFormat: 'per_share', skipped: 0 },
      errors: ['Could not detect header row. Expected Symbol, Qty, Price columns.'],
    };
  }

  const rawHeaders = rawRows[headerIndex] ?? [];
  const normalized = normalizeHeaders(rawHeaders);
  const priceFormat = detectPriceFormat(normalized);

  const symbolIdx = normalized.indexOf('symbol');
  const actionIdx =
    normalized.indexOf('action') !== -1
      ? normalized.indexOf('action')
      : normalized.indexOf('trade_type') !== -1
        ? normalized.indexOf('trade_type')
        : normalized.indexOf('type');
  const qtyIdx = normalized.indexOf('quantity');
  const priceIdx = normalized.indexOf('price');
  const totalIdx = normalized.indexOf('total');
  const dateIdx = normalized.indexOf('date');
  const feesIdx = normalized.indexOf('fees');
  const exchangeIdx = normalized.indexOf('exchange');

  const trades: ParsedTrade[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (let i = headerIndex + 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.length === 0 || row.every((c) => !c.trim())) {
      skipped++;
      continue;
    }

    const rowObj: Record<string, string> = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      rowObj[rawHeaders[c] ?? `col_${c}`] = row[c] ?? '';
    }

    const symbol = (symbolIdx !== -1 ? row[symbolIdx] : '')?.trim() || '';
    if (!symbol) {
      skipped++;
      continue;
    }

    const rawDate = (dateIdx !== -1 ? row[dateIdx] : '')?.trim() || '';
    const date = parseDate(rawDate);
    if (!date) {
      errors.push(`Row ${i + 1}: Invalid date "${rawDate}"`);
      continue;
    }

    const rawAction = (actionIdx !== -1 ? row[actionIdx] : '')?.trim() || '';
    const action = normalizeTradeType(rawAction, rowObj);
    if (!action) {
      errors.push(`Row ${i + 1}: Unrecognized trade type "${rawAction}"`);
      continue;
    }

    const rawQty = (qtyIdx !== -1 ? row[qtyIdx] : '')?.trim() || '';
    const quantity = parseAmount(rawQty);
    if (quantity === null || quantity <= 0) {
      errors.push(`Row ${i + 1}: Invalid quantity "${rawQty}"`);
      continue;
    }

    let perSharePrice = 0;
    let totalAmount = 0;

    if (priceFormat === 'total' && totalIdx !== -1 && row[totalIdx]) {
      const rawTot = row[totalIdx]!.trim();
      const parsedTot = parseAmount(rawTot);
      if (parsedTot === null || parsedTot < 0) {
        errors.push(`Row ${i + 1}: Invalid total amount "${rawTot}"`);
        continue;
      }
      totalAmount = parsedTot;
      perSharePrice = Number((totalAmount / quantity).toFixed(4));
    } else {
      const rawPr = (priceIdx !== -1 ? row[priceIdx] : '')?.trim() || '';
      const parsedPr = parseAmount(rawPr);
      if (parsedPr === null || parsedPr < 0) {
        errors.push(`Row ${i + 1}: Invalid price "${rawPr}"`);
        continue;
      }
      perSharePrice = parsedPr;
      totalAmount = Number((quantity * perSharePrice).toFixed(2));
    }

    const rawFees = (feesIdx !== -1 ? row[feesIdx] : '')?.trim() || '';
    const fees = parseAmount(rawFees) ?? 0;
    const exchange = (exchangeIdx !== -1 ? row[exchangeIdx] : '')?.trim() || 'NSE';

    trades.push({
      symbol,
      action,
      quantity,
      perSharePrice,
      totalAmount,
      date,
      fees,
      exchange,
    });
  }

  return {
    trades,
    meta: {
      headerIndex,
      priceFormat,
      skipped,
    },
    errors,
  };
}

/* ==========================================================================
 * Zerodha Tax P&L (Advanced) Multi-Sheet Import Pipeline
 * ========================================================================== */

export type SheetData = (string | number | null | undefined)[][];

export interface ZerodhaWorkbook {
  sheets: Record<string, SheetData>;
  sheetNames?: string[];
}

export interface ZerodhaImportContext {
  brokerAccountId: string;
  settlementAccountId: string;
  reportFrom?: string;
  reportTo?: string;
}

export interface ZerodhaImportResult {
  validRows: InvestmentLogInput[];
  errors: ImportRowError[];
  duplicateCount: number;
  dateRange: { from: string; to: string } | null;
  summary: {
    buyCount: number;
    sellCount: number;
    feeCount: number;
    dividendCount: number;
    outOfRangeCount: number;
    totalPerTradeCharges: number;
    totalOtherDebitsCharges: number;
    sheet2ReportedCharges?: number;
    reconciliationDelta?: number;
  };
  reconciliation: {
    perTradeFees: number;
    otherDebitFees: number;
    totalCalculatedFees: number;
    expectedTotalFees: number | null;
    delta: number;
    passed: boolean;
    requiresConfirmation: boolean;
  };
}

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    return val.toISOString().split('T')[0] ?? '';
  }
  return String(val).trim();
}

function cleanNumber(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (!val) return 0;
  const parsed = parseAmount(String(val));
  return parsed !== null ? parsed : 0;
}

function findSheet(
  workbook: ZerodhaWorkbook,
  pattern: RegExp
): { name: string; rows: SheetData } | null {
  for (const name of Object.keys(workbook.sheets)) {
    if (pattern.test(name)) {
      return { name, rows: workbook.sheets[name] ?? [] };
    }
  }
  return null;
}

/**
 * Extracts the overall report date range from Sheet 1 or other title rows
 * (e.g. "Tradewise Exits from 2024-04-01 to 2025-03-31").
 */
export function extractReportDateRange(
  workbook: ZerodhaWorkbook
): { from: string; to: string; sourceSheet: string } | null {
  const dateRegex = /from\s+(\d{1,4}[-/]\d{1,2}[-/]\d{1,4})\s+to\s+(\d{1,4}[-/]\d{1,2}[-/]\d{1,4})/i;

  for (const [sheetName, rows] of Object.entries(workbook.sheets)) {
    const searchLimit = Math.min(rows.length, 25);
    for (let r = 0; r < searchLimit; r++) {
      const row = rows[r];
      if (!row) continue;
      for (const cell of row) {
        const str = cleanCell(cell);
        const match = dateRegex.exec(str);
        if (match && match[1] && match[2]) {
          const fromParsed = parseDate(match[1]) ?? parseBankDate(match[1]);
          const toParsed = parseDate(match[2]) ?? parseBankDate(match[2]);
          if (fromParsed && toParsed) {
            return { from: fromParsed, to: toParsed, sourceSheet: sheetName };
          }
        }
      }
    }
  }
  return null;
}

/**
 * Builds dedup key with account_id distinguishing BUY, SELL, FEE, and DIVIDEND.
 */
export function buildInvestmentDedupKey(item: {
  action: string;
  symbol?: string | null;
  description?: string | null;
  date: string;
  quantity?: number | null;
  price?: number | null;
  fees?: number | null;
  account_id?: string | null;
  linked_account_id?: string | null;
}): string {
  const acct = item.account_id ?? item.linked_account_id ?? '';
  const date = item.date;
  if (item.action === 'FEE') {
    return `FEE|${(item.description ?? '').trim()}|${date}|${item.fees ?? 0}|${acct}`;
  }
  if (item.action === 'DIVIDEND') {
    return `DIVIDEND|${(item.symbol ?? '').trim()}|${date}|${item.quantity ?? 0}|${item.price ?? 0}|${acct}`;
  }
  return `${item.action}|${(item.symbol ?? '').trim()}|${date}|${item.quantity ?? 0}|${item.price ?? 0}|${acct}`;
}

/**
 * Parses a Zerodha Tax P&L (Advanced) multi-sheet export.
 */
export function parseZerodhaTaxPnlAdvanced(
  workbook: ZerodhaWorkbook,
  ctx: ZerodhaImportContext,
  existingKeys: string[] = []
): ZerodhaImportResult {
  const dateRange = extractReportDateRange(workbook);
  const reportFrom = ctx.reportFrom ?? dateRange?.from;
  const reportTo = ctx.reportTo ?? dateRange?.to;

  const existingSet = new Set(existingKeys);
  const seenInBatch = new Set<string>();

  const validRows: InvestmentLogInput[] = [];
  const errors: ImportRowError[] = [];

  let buyCount = 0;
  let sellCount = 0;
  let feeCount = 0;
  let dividendCount = 0;
  let outOfRangeCount = 0;
  let totalPerTradeCharges = 0;
  let totalOtherDebitsCharges = 0;
  let duplicateCount = 0;

  // --------------------------------------------------------------------------
  // 1. Sheet 1: "Tradewise Exits"
  // --------------------------------------------------------------------------
  const sheet1 = findSheet(workbook, /tradewise\s*exits/i);
  if (sheet1) {
    let currentSection: string | null = null;
    let inSkippedSection = false;
    let colMap: Record<string, number> | null = null;

    for (let i = 0; i < sheet1.rows.length; i++) {
      const row = sheet1.rows[i];
      if (!row || row.length === 0) continue;

      // Check for section headers across the first few cells
      let foundSectionMatch: string | null = null;
      for (let c = 0; c < Math.min(row.length, 4); c++) {
        const cellText = cleanCell(row[c]);
        const secMatch =
          /^(?:Equity(?:\s*-\s*|\s+))?(Intraday|Short\s*Term|Long\s*Term|Buyback|Delivery)$/i.exec(cellText) ??
          /^Equity\s*-\s*(Intraday|Short\s*Term|Long\s*Term|Buyback|Delivery)/i.exec(cellText) ??
          /^Equity$/i.exec(cellText);
        if (secMatch) {
          foundSectionMatch = cellText;
          break;
        }
        if (/^(Mutual\s*Funds|F\s*&\s*O|Currency|Commodity)/i.test(cellText)) {
          foundSectionMatch = '__SKIP__';
          break;
        }
      }

      if (foundSectionMatch) {
        if (foundSectionMatch === '__SKIP__') {
          currentSection = null;
          inSkippedSection = true;
        } else {
          currentSection = foundSectionMatch;
          inSkippedSection = false;
        }
        colMap = null;
        continue;
      }

      if (inSkippedSection) continue;

      // Look for the table header row (or re-detect if a new table header appears)
      const normalizedCells = row.map((c) => cleanCell(c).toLowerCase());
      const hasSymbol = normalizedCells.some((c) => c === 'symbol');
      const hasDateOrQty = normalizedCells.some((c) => c.includes('date') || c.includes('quantity') || c === 'qty');

      if (hasSymbol && hasDateOrQty) {
        if (!currentSection) currentSection = 'Equity';
        colMap = {};
        for (let c = 0; c < normalizedCells.length; c++) {
          const cell = normalizedCells[c]!;
          if (cell === 'symbol') colMap.symbol = c;
          else if (cell === 'isin') colMap.isin = c;
          else if ((cell.includes('entry') || cell.includes('buy')) && cell.includes('date')) colMap.entryDate = c;
          else if ((cell.includes('exit') || cell.includes('sell')) && cell.includes('date')) colMap.exitDate = c;
          else if (cell.includes('quantity') || cell === 'qty') colMap.quantity = c;
          else if (cell.includes('buy') && cell.includes('value')) colMap.buyValue = c;
          else if (cell.includes('sell') && cell.includes('value')) colMap.sellValue = c;
          else if (cell === 'brokerage') colMap.brokerage = c;
          else if (cell.includes('exchange') && cell.includes('charge')) colMap.exchangeCharges = c;
          else if (cell === 'ipft') colMap.ipft = c;
          else if (cell.includes('sebi')) colMap.sebiCharges = c;
          else if (cell === 'cgst') colMap.cgst = c;
          else if (cell === 'sgst') colMap.sgst = c;
          else if (cell === 'igst') colMap.igst = c;
          else if (cell.includes('stamp')) colMap.stampDuty = c;
          else if (cell === 'stt' || cell.includes('securities transaction tax')) colMap.stt = c;
        }
        continue;
      }

      if (!currentSection) continue;

      // If header is mapped, parse trade row
      if (colMap && colMap.symbol !== undefined) {
        const symbol = cleanCell(row[colMap.symbol]);
        if (!symbol || /^total/i.test(symbol) || symbol.includes('Tradewise Exits')) {
          continue;
        }

        const rawQty = cleanNumber(colMap.quantity !== undefined ? row[colMap.quantity] : 0);
        const qty = Math.abs(rawQty);
        if (qty <= 0) continue;

        const buyValue = Math.abs(cleanNumber(colMap.buyValue !== undefined ? row[colMap.buyValue] : 0));
        const sellValue = Math.abs(cleanNumber(colMap.sellValue !== undefined ? row[colMap.sellValue] : 0));

        const rawEntryDate = cleanCell(colMap.entryDate !== undefined ? row[colMap.entryDate] : '');
        const rawExitDate = cleanCell(colMap.exitDate !== undefined ? row[colMap.exitDate] : '');

        const entryDate = parseDate(rawEntryDate) ?? parseBankDate(rawEntryDate);
        const exitDate = parseDate(rawExitDate) ?? parseBankDate(rawExitDate);

        if (!entryDate) {
          errors.push({ row: i + 1, reason: `Invalid Entry Date "${rawEntryDate}" for ${symbol}` });
          continue;
        }
        if (!exitDate) {
          errors.push({ row: i + 1, reason: `Invalid Exit Date "${rawExitDate}" for ${symbol}` });
          continue;
        }

        const isin = cleanCell(colMap.isin !== undefined ? row[colMap.isin] : '');

        // 9 charge columns
        const brokerage = cleanNumber(colMap.brokerage !== undefined ? row[colMap.brokerage] : 0);
        const exchangeCharges = cleanNumber(colMap.exchangeCharges !== undefined ? row[colMap.exchangeCharges] : 0);
        const ipft = cleanNumber(colMap.ipft !== undefined ? row[colMap.ipft] : 0);
        const sebiCharges = cleanNumber(colMap.sebiCharges !== undefined ? row[colMap.sebiCharges] : 0);
        const cgst = cleanNumber(colMap.cgst !== undefined ? row[colMap.cgst] : 0);
        const sgst = cleanNumber(colMap.sgst !== undefined ? row[colMap.sgst] : 0);
        const igst = cleanNumber(colMap.igst !== undefined ? row[colMap.igst] : 0);
        const stampDuty = cleanNumber(colMap.stampDuty !== undefined ? row[colMap.stampDuty] : 0);
        const stt = cleanNumber(colMap.stt !== undefined ? row[colMap.stt] : 0);

        const tradeCharges = Math.max(
          0,
          Math.round(
            (brokerage + exchangeCharges + ipft + sebiCharges + cgst + sgst + igst + stampDuty + stt) * 100
          ) / 100
        );

        totalPerTradeCharges = Math.round((totalPerTradeCharges + tradeCharges) * 100) / 100;

        const buyPrice = qty > 0 ? Number((buyValue / qty).toFixed(4)) : 0;
        const sellPrice = qty > 0 ? Number((sellValue / qty).toFixed(4)) : 0;

        const entryOutOfRange = reportFrom && reportTo ? (entryDate < reportFrom || entryDate > reportTo) : false;
        const exitOutOfRange = reportFrom && reportTo ? (exitDate < reportFrom || exitDate > reportTo) : false;

        if (entryOutOfRange) outOfRangeCount++;
        if (exitOutOfRange) outOfRangeCount++;

        // BUY row
        const buyRow: InvestmentLogInput = {
          date: entryDate,
          symbol,
          exchange: 'NSE',
          action: 'BUY',
          quantity: qty,
          price: buyPrice,
          fees: 0,
          fees_source: 'broker_tax_pnl',
          account_id: ctx.brokerAccountId,
          linked_account_id: ctx.brokerAccountId,
          asset_type: 'Stock',
          notes: `Imported from Zerodha Tax P&L (${currentSection})`,
          source_metadata: {
            isin,
            section: currentSection,
            entryDate: rawEntryDate,
            exitDate: rawExitDate,
            reportFrom,
            reportTo,
            outOfRange: entryOutOfRange,
          },
        };

        const buyKey = buildInvestmentDedupKey(buyRow);
        if (existingSet.has(buyKey) || seenInBatch.has(buyKey)) {
          duplicateCount++;
        } else {
          seenInBatch.add(buyKey);
          validRows.push(buyRow);
          buyCount++;
        }

        // SELL row
        const sellRow: InvestmentLogInput = {
          date: exitDate,
          symbol,
          exchange: 'NSE',
          action: 'SELL',
          quantity: qty,
          price: sellPrice,
          fees: tradeCharges,
          fees_source: 'broker_tax_pnl',
          account_id: ctx.brokerAccountId,
          linked_account_id: ctx.brokerAccountId,
          asset_type: 'Stock',
          notes: `Imported from Zerodha Tax P&L (${currentSection})`,
          source_metadata: {
            isin,
            section: currentSection,
            entryDate: rawEntryDate,
            exitDate: rawExitDate,
            reportFrom,
            reportTo,
            chargesBreakdown: {
              brokerage,
              exchangeCharges,
              ipft,
              sebiCharges,
              cgst,
              sgst,
              igst,
              stampDuty,
              stt,
              total: tradeCharges,
            },
            outOfRange: exitOutOfRange,
          },
        };

        const sellKey = buildInvestmentDedupKey(sellRow);
        if (existingSet.has(sellKey) || seenInBatch.has(sellKey)) {
          duplicateCount++;
        } else {
          seenInBatch.add(sellKey);
          validRows.push(sellRow);
          sellCount++;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. Sheet 7: "Other Debits and Credits"
  // --------------------------------------------------------------------------
  const sheet7 = findSheet(workbook, /other\s*debits\s*(and|&)\s*credits/i);
  if (sheet7) {
    let particularsCol = -1;
    let postingDateCol = -1;
    let debitCol = -1;
    let creditCol = -1;

    for (let i = 0; i < sheet7.rows.length; i++) {
      const row = sheet7.rows[i];
      if (!row || row.length === 0) continue;

      if (particularsCol === -1) {
        const norm = row.map((c) => cleanCell(c).toLowerCase());
        const pIdx = norm.findIndex((c) => c.includes('particular'));
        const dIdx = norm.findIndex((c) => c.includes('posting') && c.includes('date'));
        if (pIdx !== -1 && dIdx !== -1) {
          particularsCol = pIdx;
          postingDateCol = dIdx;
          debitCol = norm.findIndex((c) => c === 'debit');
          creditCol = norm.findIndex((c) => c === 'credit');
          continue;
        }
      }

      if (particularsCol !== -1) {
        const particulars = cleanCell(row[particularsCol]);
        if (!particulars || /^total/i.test(particulars)) continue;

        const rawDate = cleanCell(postingDateCol !== -1 ? row[postingDateCol] : '');
        const postingDate = parseDate(rawDate) ?? parseBankDate(rawDate);
        if (!postingDate) continue;

        const rawDebit = debitCol !== -1 ? cleanNumber(row[debitCol]) : 0;
        const rawCredit = creditCol !== -1 ? cleanNumber(row[creditCol]) : 0;
        const debit = rawDebit > 0 ? rawDebit : rawCredit < 0 ? Math.abs(rawCredit) : 0;
        const credit = rawCredit > 0 ? rawCredit : rawDebit < 0 ? Math.abs(rawDebit) : 0;
        if (debit === 0 && credit === 0) continue;

        const netFee = debit - credit;
        totalOtherDebitsCharges = Math.round((totalOtherDebitsCharges + netFee) * 100) / 100;

        const feeOutOfRange = reportFrom && reportTo ? (postingDate < reportFrom || postingDate > reportTo) : false;
        if (feeOutOfRange) outOfRangeCount++;

        const feeRow: InvestmentLogInput =
          debit > 0
            ? {
                date: postingDate,
                symbol: 'CHARGES',
                exchange: 'NSE',
                action: 'FEE',
                quantity: 0,
                price: 0,
                fees: Math.round(debit * 100) / 100,
                fees_source: 'broker_tax_pnl',
                account_id: ctx.brokerAccountId,
                linked_account_id: ctx.brokerAccountId,
                asset_type: 'Other',
                description: particulars,
                notes: `Zerodha: ${particulars}`,
                source_metadata: {
                  particulars,
                  debit,
                  credit,
                  postingDate: rawDate,
                  reportFrom,
                  reportTo,
                  outOfRange: feeOutOfRange,
                },
              }
            : {
                date: postingDate,
                symbol: 'CREDIT',
                exchange: 'NSE',
                action: 'DIVIDEND',
                quantity: 0,
                price: Math.round(credit * 100) / 100,
                fees: 0,
                fees_source: 'broker_tax_pnl',
                account_id: ctx.brokerAccountId,
                linked_account_id: ctx.brokerAccountId,
                asset_type: 'Other',
                description: particulars,
                notes: `Zerodha Credit: ${particulars}`,
                source_metadata: {
                  particulars,
                  debit,
                  credit,
                  postingDate: rawDate,
                  reportFrom,
                  reportTo,
                  outOfRange: feeOutOfRange,
                },
              };

        const feeKey = buildInvestmentDedupKey(feeRow);
        if (existingSet.has(feeKey) || seenInBatch.has(feeKey)) {
          duplicateCount++;
        } else {
          seenInBatch.add(feeKey);
          validRows.push(feeRow);
          feeCount++;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. Sheet 10: "Dividends & Interest"
  // --------------------------------------------------------------------------
  const sheet10 = findSheet(workbook, /dividends?(?:\s*(?:and|&)\s*interest)?/i);
  if (sheet10) {
    let symCol = -1;
    let isinCol = -1;
    let dateCol = -1;
    let qtyCol = -1;
    let dpsCol = -1;
    let netCol = -1;

    for (let i = 0; i < sheet10.rows.length; i++) {
      const row = sheet10.rows[i];
      if (!row || row.length === 0) continue;

      const norm = row.map((c) => cleanCell(c).toLowerCase());
      const sIdx = norm.findIndex((c) => c === 'symbol');
      const dIdx = norm.findIndex((c) => c.includes('date') || c.includes('ex-date'));

      if (sIdx !== -1 && dIdx !== -1) {
        symCol = sIdx;
        dateCol = dIdx;
        isinCol = norm.findIndex((c) => c === 'isin');
        qtyCol = norm.findIndex((c) => c.includes('quantity') || c === 'qty');
        dpsCol = norm.findIndex((c) => c.includes('dividend per') || c.includes('interest per'));
        netCol = norm.findIndex((c) => c.includes('net dividend') || c.includes('net interest') || c === 'amount');
        continue;
      }

      if (symCol !== -1) {
        const symbol = cleanCell(row[symCol]);
        if (!symbol || /^total/i.test(symbol)) continue;

        const rawDate = cleanCell(dateCol !== -1 ? row[dateCol] : '');
        const date = parseDate(rawDate) ?? parseBankDate(rawDate);
        if (!date) continue;

        const qty = Math.abs(qtyCol !== -1 ? cleanNumber(row[qtyCol]) : 0) || 1;
        const netAmount = Math.abs(netCol !== -1 ? cleanNumber(row[netCol]) : 0);
        if (netAmount <= 0) continue;

        const price = qty > 0 ? Number((netAmount / qty).toFixed(4)) : netAmount;
        const divOutOfRange = reportFrom && reportTo ? (date < reportFrom || date > reportTo) : false;
        if (divOutOfRange) outOfRangeCount++;

        const divRow: InvestmentLogInput = {
          date,
          symbol,
          exchange: 'NSE',
          action: 'DIVIDEND',
          quantity: qty,
          price,
          fees: 0,
          fees_source: 'broker_tax_pnl',
          account_id: ctx.settlementAccountId, // Bank account
          linked_account_id: ctx.settlementAccountId,
          asset_type: 'Stock',
          notes: 'Dividend received via Zerodha',
          source_metadata: {
            isin: isinCol !== -1 ? cleanCell(row[isinCol]) : '',
            netDividendAmount: netAmount,
            dividendPerShare: dpsCol !== -1 ? cleanNumber(row[dpsCol]) : 0,
            reportFrom,
            reportTo,
            outOfRange: divOutOfRange,
          },
        };

        const divKey = buildInvestmentDedupKey(divRow);
        if (existingSet.has(divKey) || seenInBatch.has(divKey)) {
          duplicateCount++;
        } else {
          seenInBatch.add(divKey);
          validRows.push(divRow);
          dividendCount++;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. Sheet 2: "Equity and Non Equity" (Reconciliation)
  // --------------------------------------------------------------------------
  let expectedTotalFees: number | null = null;
  const sheet2 = findSheet(workbook, /equity\s*(and|&)\s*non\s*equity/i);
  if (sheet2) {
    for (const row of sheet2.rows) {
      if (!row || row.length === 0) continue;
      const headCell = cleanCell(row[1] ?? row[0]);
      if (/total\s*charges/i.test(headCell) || /^charges/i.test(headCell)) {
        for (let c = 1; c < row.length; c++) {
          const num = cleanNumber(row[c]);
          if (num > 0) {
            expectedTotalFees = num;
            break;
          }
        }
        if (expectedTotalFees !== null) break;
      }
    }
  }

  const perTradeFees = Math.round(totalPerTradeCharges * 100) / 100;
  const otherDebitFees = Math.round(totalOtherDebitsCharges * 100) / 100;
  const totalCalculatedFees = Math.round((perTradeFees + otherDebitFees) * 100) / 100;

  let delta = 0;
  if (expectedTotalFees !== null) {
    // Reconcile against per-trade charges or total fees (depending on whether sheet 2 reports equity segment charges or combined)
    delta = Math.round(
      Math.min(
        Math.abs(perTradeFees - expectedTotalFees),
        Math.abs(totalCalculatedFees - expectedTotalFees)
      ) * 100
    ) / 100;
  }

  const passed = delta <= 1;
  const requiresConfirmation = expectedTotalFees !== null && !passed;

  return {
    validRows,
    errors,
    duplicateCount,
    dateRange: dateRange ? { from: dateRange.from, to: dateRange.to } : null,
    summary: {
      buyCount,
      sellCount,
      feeCount,
      dividendCount,
      outOfRangeCount,
      totalPerTradeCharges: perTradeFees,
      totalOtherDebitsCharges: otherDebitFees,
      sheet2ReportedCharges: expectedTotalFees ?? undefined,
      reconciliationDelta: delta,
    },
    reconciliation: {
      perTradeFees,
      otherDebitFees,
      totalCalculatedFees,
      expectedTotalFees,
      delta,
      passed,
      requiresConfirmation,
    },
  };
}

export interface ExistingInvestmentDedupRow {
  id?: string | null;
  date: string;
  symbol: string;
  action: string;
  quantity: number;
  price: number;
  fees: number;
  fees_source?: string | null;
  description?: string | null;
  account_id?: string | null;
  linked_account_id?: string | null;
}

export interface TaxPnlEnrichmentUpdate {
  id: string;
  patch: Partial<InvestmentLogInput>;
}

/**
 * Reconciles newly parsed Tax P&L rows against existing `investment_log` rows so that
 * uploading Tradebook first and Tax P&L second enriches existing `fees: 0` SELL rows
 * (both exact 1:1 matches and partial-fill same-day aggregates) instead of duplicating
 * or skipping their brokerage/STT/GST charges.
 */
export function reconcileTaxPnlAgainstExisting(
  validRows: InvestmentLogInput[],
  existingRows: ExistingInvestmentDedupRow[],
  brokerAccountId: string
): {
  rowsToInsert: InvestmentLogInput[];
  updates: TaxPnlEnrichmentUpdate[];
  duplicateCountDelta: number;
} {
  const rowsToInsert: InvestmentLogInput[] = [];
  const updates: TaxPnlEnrichmentUpdate[] = [];
  let duplicateCountDelta = 0;
  const usedExistingIds = new Set<string>();

  const existingForAccount = existingRows.filter((e) => {
    const acct = e.account_id ?? e.linked_account_id ?? '';
    return acct === brokerAccountId;
  });

  for (const row of validRows) {
    if (row.action === 'SELL') {
      const targetFees = Math.round((row.fees ?? 0) * 100) / 100;
      const sym = row.symbol.trim().toUpperCase();

      // 1. Exact 1:1 match against an unenriched Tradebook SELL row
      const exactMatch = existingForAccount.find(
        (e) =>
          e.id &&
          !usedExistingIds.has(e.id) &&
          e.action === 'SELL' &&
          e.symbol.trim().toUpperCase() === sym &&
          e.date === row.date &&
          Math.abs(Number(e.quantity) - (row.quantity ?? 0)) < 1e-6 &&
          Math.abs(Number(e.price) - (row.price ?? 0)) < 0.01 &&
          e.fees_source !== 'broker_tax_pnl' &&
          Number(e.fees) === 0
      );

      if (exactMatch?.id) {
        usedExistingIds.add(exactMatch.id);
        updates.push({
          id: exactMatch.id,
          patch: {
            fees: targetFees,
            fees_source: 'broker_tax_pnl',
            source_metadata: row.source_metadata,
          },
        });
        continue;
      }

      // 2. Partial-fill aggregate match: multiple Tradebook SELL fills on the same date whose
      // quantities sum to the aggregated Tax P&L exit quantity.
      const candidateFills = existingForAccount.filter(
        (e) =>
          e.id &&
          !usedExistingIds.has(e.id) &&
          e.action === 'SELL' &&
          e.symbol.trim().toUpperCase() === sym &&
          e.date === row.date &&
          e.fees_source !== 'broker_tax_pnl' &&
          Number(e.fees) === 0
      );

      const totalCandidateQty = candidateFills.reduce((sum, f) => sum + Number(f.quantity), 0);
      if (candidateFills.length > 0 && Math.abs(totalCandidateQty - (row.quantity ?? 0)) < 1e-6) {
        let allocated = 0;
        candidateFills.forEach((fill, idx) => {
          if (!fill.id) return;
          usedExistingIds.add(fill.id);
          const isLast = idx === candidateFills.length - 1;
          const fillFee = isLast
            ? Math.max(0, Math.round((targetFees - allocated) * 100) / 100)
            : Math.round(((targetFees * Number(fill.quantity)) / totalCandidateQty) * 100) / 100;
          allocated = Math.round((allocated + fillFee) * 100) / 100;
          updates.push({
            id: fill.id,
            patch: {
              fees: fillFee,
              fees_source: 'broker_tax_pnl',
              source_metadata: row.source_metadata,
            },
          });
        });
        continue;
      }
    }

    if (row.action === 'BUY') {
      const sym = row.symbol.trim().toUpperCase();
      const candidateBuys = existingForAccount.filter(
        (e) =>
          e.action === 'BUY' &&
          e.symbol.trim().toUpperCase() === sym &&
          e.date === row.date &&
          e.fees_source !== 'broker_tax_pnl'
      );
      const totalBuyQty = candidateBuys.reduce((sum, b) => sum + Number(b.quantity), 0);
      if (candidateBuys.length > 0 && Math.abs(totalBuyQty - (row.quantity ?? 0)) < 1e-6) {
        duplicateCountDelta++;
        continue;
      }
    }

    rowsToInsert.push(row);
  }

  return { rowsToInsert, updates, duplicateCountDelta };
}

/**
 * Guards against partial-fill double counting when Tax P&L was uploaded first and Tradebook
 * is uploaded second: if existing `broker_tax_pnl` rows for `(action, symbol, date, account)`
 * already cover the exact total quantity of a Tradebook group, skip those Tradebook fills.
 */
export function filterTradebookRowsCoveredByTaxPnl(
  validRows: InvestmentLogInput[],
  existingRows: ExistingInvestmentDedupRow[],
  linkedAccountId: string
): {
  rowsToInsert: InvestmentLogInput[];
  coveredDuplicateCount: number;
} {
  const taxPnlQtyByGroup = new Map<string, number>();
  for (const e of existingRows) {
    if (e.fees_source !== 'broker_tax_pnl') continue;
    const acct = e.account_id ?? e.linked_account_id ?? '';
    if (acct !== linkedAccountId) continue;
    const key = `${e.action}|${e.symbol.trim().toUpperCase()}|${e.date}`;
    taxPnlQtyByGroup.set(key, (taxPnlQtyByGroup.get(key) ?? 0) + Number(e.quantity));
  }

  const tradebookQtyByGroup = new Map<string, number>();
  for (const r of validRows) {
    const key = `${r.action}|${r.symbol.trim().toUpperCase()}|${r.date}`;
    tradebookQtyByGroup.set(key, (tradebookQtyByGroup.get(key) ?? 0) + Number(r.quantity ?? 0));
  }

  const coveredGroups = new Set<string>();
  for (const [key, tbQty] of tradebookQtyByGroup.entries()) {
    const taxQty = taxPnlQtyByGroup.get(key);
    if (taxQty !== undefined && Math.abs(taxQty - tbQty) < 1e-6) {
      coveredGroups.add(key);
    }
  }

  if (coveredGroups.size === 0) {
    return { rowsToInsert: validRows, coveredDuplicateCount: 0 };
  }

  const rowsToInsert: InvestmentLogInput[] = [];
  let coveredDuplicateCount = 0;
  for (const r of validRows) {
    const key = `${r.action}|${r.symbol.trim().toUpperCase()}|${r.date}`;
    if (coveredGroups.has(key)) {
      coveredDuplicateCount++;
    } else {
      rowsToInsert.push(r);
    }
  }

  return { rowsToInsert, coveredDuplicateCount };
}
