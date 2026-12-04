'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BROKERS } from '@repo/shared/logic';
import { useAccounts } from '@/hooks/useAccounts';
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { accountItems } from '@/components/shared/form-fields/AccountSelectField';
import { ImportResultSummary, type ImportResult } from '@/components/shared/ImportResultSummary';
import { InstitutionLogo } from '@/components/shared/InstitutionLogo';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { MAX_IMPORT_FILE_SIZE_BYTES } from '@/lib/importLimits';
import { ColumnMapper, BROKER_MAPPABLE_FIELDS } from '@/components/shared/ColumnMapper';
import { chunkCsv } from '@/lib/chunkCsv';
import { isExcelFile, parseExcelToCsv, parseExcelWorkbook } from '@/lib/excelParser';

interface BrokerImportDialogProps {
  onClose: () => void;
}

/** Same rationale as the generic ImportDialog's COMMIT_CHUNK_SIZE — keeps each commit request
 * inside one serverless function's execution timeout. No reconciliation self-check exists for
 * broker imports (trades have no running balance column), so unlike bank-statement import this
 * needed no chunk-aware state to thread through — it's a direct mirror of the generic dialog. */
const COMMIT_CHUNK_SIZE = 200;

type Step = 'options' | 'previewing' | 'mapping' | 'preview' | 'committing' | 'partial' | 'done';
type ImportMode = 'tradebook' | 'tax_pnl';

function isTaxPnlWorkbook(sheets: Record<string, string[][]>): boolean {
  const names = Object.keys(sheets);
  return names.some(
    (s) =>
      /tradewise\s*exits/i.test(s) ||
      (/equity\s*(and|&)\s*non\s*equity/i.test(s) &&
        names.some((other) => /other\s*debits|dividend/i.test(other)))
  );
}

export function BrokerImportDialog({ onClose }: BrokerImportDialogProps) {
  const queryClient = useQueryClient();
  const { data: accounts } = useAccounts(true);
  const accountItemsMap = useMemo(() => accountItems(accounts), [accounts]);
  const [step, setStep] = useState<Step>('options');
  const [importMode, setImportMode] = useState<ImportMode>('tradebook');
  const [broker, setBroker] = useState<string>('ZERODHA');
  const [linkedAccountId, setLinkedAccountId] = useState<string>('');
  const [settlementAccountId, setSettlementAccountId] = useState<string>('');
  const [workbookData, setWorkbookData] = useState<{ sheets: Record<string, string[][]> } | null>(null);
  const [reconciliationConfirmed, setReconciliationConfirmed] = useState(false);
  const [csvText, setCsvText] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [remainingChunks, setRemainingChunks] = useState<string[]>([]);
  const [remainingRowOffset, setRemainingRowOffset] = useState(0);

  async function runImport(csv: string, commit: boolean, overrideMapping?: Record<string, string>) {
    const res = await fetch('/api/import/broker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csv,
        broker,
        linked_account_id: linkedAccountId,
        broker_account_id: linkedAccountId,
        settlement_account_id: settlementAccountId || linkedAccountId,
        commit,
        mapping: overrideMapping,
      }),
    });
    const data = await res.json();
    if (res.status === 422 && data.needsMapping) {
      setHeaders(data.headers ?? []);
      setErrorMessage(data.error ?? null);
      setStep('mapping');
      return null;
    }
    if (!res.ok) throw new Error(data.detail ? `${data.error ?? 'Import failed'} (${data.detail})` : (data.error ?? 'Import failed'));
    return data as ImportResult;
  }

  async function runImportWorkbook(wb: { sheets: Record<string, string[][]> }, commit: boolean, forceReconcile = false) {
    const res = await fetch('/api/import/broker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workbook: wb,
        broker,
        broker_account_id: linkedAccountId,
        settlement_account_id: settlementAccountId || linkedAccountId,
        commit,
        reconciliation_confirmed: forceReconcile,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail ? `${data.error ?? 'Import failed'} (${data.detail})` : (data.error ?? 'Import failed'));
    return data as ImportResult;
  }

  async function handleFile(file: File) {
    if (!linkedAccountId) return;
    if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      toast.error(`${file.name} is too large — the max import size is 10MB.`);
      return;
    }
    setErrorMessage(null);
    setStep('previewing');

    try {
      if (await isExcelFile(file)) {
        const sheets = await parseExcelWorkbook(file);
        if (isTaxPnlWorkbook(sheets)) {
          setWorkbookData({ sheets });
          setCsvText(null);
          const preview = await runImportWorkbook({ sheets }, false);
          if (preview) {
            if (preview.validCount === 0 && preview.duplicateCount === 0 && preview.errors.length === 0) {
              setErrorMessage(
                'No equity trades, charges, or dividends were found in this Tax P&L workbook. Please verify the file has populated rows.'
              );
              setStep('options');
              return;
            }
            setResult(preview);
            setStep('preview');
          }
          return;
        }
        if (importMode === 'tax_pnl') {
          const found = Object.keys(sheets).join(', ') || 'none';
          setErrorMessage(
            `This Excel file does not look like a Zerodha Tax P&L workbook (found sheets: ${found}). Upload the Tax P&L (.xlsx) from Zerodha Console → Reports → Tax P&L, or switch to the Tradebook tab.`
          );
          setStep('options');
          return;
        }
        const text = await parseExcelToCsv(file);
        setWorkbookData(null);
        setCsvText(text);
        const preview = await runImport(text, false);
        if (preview) {
          setResult(preview);
          setStep('preview');
        }
        return;
      }

      setWorkbookData(null);
      const text = await file.text();
      setCsvText(text);
      const preview = await runImport(text, false);
      if (preview) {
        setResult(preview);
        setStep('preview');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse file');
      setStep('options');
    }
  }

  async function handleApplyMapping() {
    if (!csvText) return;
    setErrorMessage(null);
    setStep('previewing');
    try {
      const preview = await runImport(csvText, false, mapping);
      if (preview) {
        setResult(preview);
        setStep('preview');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse file');
      setStep('mapping');
    }
  }

  /** Commits `chunks` sequentially — each an independent DB transaction, so a failure partway
   * through leaves already-committed rows in place instead of losing the whole import. Mirrors
   * the generic ImportDialog's commitChunks; see BankStatementImportDialog for the variant that
   * also has to thread reconciliation state across chunks. */
  async function commitChunks(chunks: string[], base: ImportResult, rowOffset: number) {
    let accumulated = base;
    let offset = rowOffset;
    const mappingToSend = Object.keys(mapping).length ? mapping : undefined;

    for (let i = 0; i < chunks.length; i++) {
      setProgress({ done: i, total: chunks.length });
      const chunkRowCount = chunks[i]!.split(/\r\n|\n/).filter((line) => line.length > 0).length - 1;
      try {
        const chunkResult = await runImport(chunks[i]!, true, mappingToSend);
        if (!chunkResult) throw new Error('This file needs column mapping confirmed again before it can commit.');

        accumulated = {
          ...accumulated,
          committed: accumulated.committed + chunkResult.committed,
          errors: [...accumulated.errors, ...chunkResult.errors.map((e) => ({ ...e, row: e.row + offset }))],
        };
        setResult(accumulated);
        offset += chunkRowCount;
      } catch (err) {
        setRemainingChunks(chunks.slice(i));
        setRemainingRowOffset(offset);
        setErrorMessage(
          `Import stopped partway — ${accumulated.committed} trade${accumulated.committed === 1 ? '' : 's'} already saved. ${
            err instanceof Error ? err.message : 'That request failed.'
          } The rest weren't touched; retry to pick up where this left off.`
        );
        setStep('partial');
        return;
      }
    }

    setProgress(null);
    setRemainingChunks([]);
    setStep('done');
    queryClient.invalidateQueries({ queryKey: ['investmentLog'] });
    queryClient.invalidateQueries({ queryKey: ['allInvestmentLog'] });
    queryClient.invalidateQueries({ queryKey: ['holdings'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['transactionsCount'] });
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
    queryClient.invalidateQueries({ queryKey: ['monthlyOverview'] });
    queryClient.invalidateQueries({ queryKey: ['monthlyTransactionSummary'] });
    queryClient.invalidateQueries({ queryKey: ['netWorth'] });
    toast.success(`Imported ${accumulated.committed} trade${accumulated.committed === 1 ? '' : 's'}.`);
  }

  async function handleConfirm() {
    if (!result) return;
    setErrorMessage(null);
    setStep('committing');

    if (workbookData) {
      try {
        const commitRes = await runImportWorkbook(workbookData, true, reconciliationConfirmed);
        setResult(commitRes);
        setStep('done');
        queryClient.invalidateQueries({ queryKey: ['investmentLog'] });
        queryClient.invalidateQueries({ queryKey: ['allInvestmentLog'] });
        queryClient.invalidateQueries({ queryKey: ['holdings'] });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['transactionsCount'] });
        queryClient.invalidateQueries({ queryKey: ['accounts'] });
        queryClient.invalidateQueries({ queryKey: ['monthlyOverview'] });
        queryClient.invalidateQueries({ queryKey: ['monthlyTransactionSummary'] });
        queryClient.invalidateQueries({ queryKey: ['netWorth'] });
        toast.success(`Imported ${commitRes.committed || commitRes.validCount} trades, charges, and dividends.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Import commit failed');
        setStep('preview');
      }
      return;
    }

    if (!csvText) return;
    const base: ImportResult = { ...result, committed: 0, errors: [] };
    setResult(base);
    await commitChunks(chunkCsv(csvText, COMMIT_CHUNK_SIZE), base, 0);
  }

  async function handleRetryRemaining() {
    if (!result) return;
    setErrorMessage(null);
    setStep('committing');
    await commitChunks(remainingChunks, result, remainingRowOffset);
  }

  const mappingComplete = ['date', 'symbol', 'tradeType', 'quantity', 'price'].every((f) => !!mapping[f]);
  const reconciliationBlocked =
    result?.taxPnlReconciliation &&
    result.taxPnlReconciliation.requiresConfirmation &&
    !reconciliationConfirmed;
  const canConfirm = !!result && (result.validCount > 0 || (result.enrichedCount ?? 0) > 0) && !reconciliationBlocked;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import from Broker</DialogTitle>
          <DialogDescription>
            Import your broker&apos;s tradebook or Zerodha Tax P&amp;L report as-is — no template needed.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
        {errorMessage && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{errorMessage}</p>}

        {step === 'options' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">Report Type</span>
              <ToggleGroup
                value={importMode}
                onValueChange={(v) => {
                  const nextMode = v as ImportMode;
                  setImportMode(nextMode);
                  setErrorMessage(null);
                  if (nextMode === 'tax_pnl') setBroker('ZERODHA');
                }}
                size="sm"
                aria-label="Broker report type"
              >
                <ToggleGroupItem value="tradebook">Tradebook</ToggleGroupItem>
                <ToggleGroupItem value="tax_pnl">Tax P&amp;L Report</ToggleGroupItem>
              </ToggleGroup>
            </div>

            {importMode === 'tax_pnl' && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs text-muted-foreground leading-relaxed">
                Download from <span className="font-medium text-foreground">Zerodha Console → Reports → Tax P&amp;L (.xlsx)</span>.
                Imports equity buy/sell trades, per-trade charges (brokerage, STT, GST, stamp duty), other debits/credits, and dividends.
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Broker</label>
                <Select value={broker} onValueChange={(v) => setBroker(v ?? 'ZERODHA')} disabled={importMode === 'tax_pnl'}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BROKERS.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        <InstitutionLogo institutionId={b.id} domain={b.domain} logo={b.logo} />
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Broker / Demat Account</label>
                <Select
                  items={accountItemsMap}
                  value={linkedAccountId}
                  onValueChange={(v) => {
                    const id = v ?? '';
                    setLinkedAccountId(id);
                    if (!settlementAccountId) setSettlementAccountId(id);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select broker account">
                      {linkedAccountId ? accountItemsMap[linkedAccountId] ?? linkedAccountId : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts?.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {importMode === 'tax_pnl' && (
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Dividend Settlement Account{' '}
                  <span className="text-muted-foreground text-xs font-normal">
                    (Bank account where dividends are credited)
                  </span>
                </label>
                <Select
                  items={accountItemsMap}
                  value={settlementAccountId}
                  onValueChange={(v) => setSettlementAccountId(v ?? '')}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select bank account for dividends">
                      {settlementAccountId ? accountItemsMap[settlementAccountId] ?? settlementAccountId : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts?.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <FileDropzone
              onFile={handleFile}
              disabled={!linkedAccountId}
              accept={importMode === 'tax_pnl' ? '.xlsx,.xls' : '.csv,.xlsx,.xls'}
              title={importMode === 'tax_pnl' ? 'Click to choose your Tax P&L (.xlsx) file' : 'Click to choose your tradebook file'}
              subtitle={
                importMode === 'tax_pnl'
                  ? 'Multi-sheet Zerodha Tax P&L Excel workbook (Tradewise Exits, Charges & Dividends)'
                  : 'CSV or Excel (.xlsx) export from your broker'
              }
              disabledSubtitle="Select a broker / demat account first"
            />
          </div>
        )}

        {step === 'previewing' && <p className="text-muted-foreground py-8 text-center text-sm">Reading file…</p>}

        {step === 'mapping' && (
          <ColumnMapper headers={headers} fields={BROKER_MAPPABLE_FIELDS} value={mapping} onChange={setMapping} />
        )}

        {step === 'preview' &&
          result?.taxPnlReconciliation &&
          result.taxPnlReconciliation.requiresConfirmation && (
            <div className="rounded-lg border border-warning/50 bg-warning/10 p-3 text-xs text-warning-foreground space-y-2 mb-3">
              <p className="font-semibold text-sm">Charges Reconciliation Delta: ₹{result.taxPnlReconciliation.delta}</p>
              <p>
                Calculated charges differ from Sheet 2 reported charges. Please verify the preview trades below.
              </p>
              <label className="flex items-center gap-2 cursor-pointer font-medium pt-1">
                <input
                  type="checkbox"
                  checked={reconciliationConfirmed}
                  onChange={(e) => setReconciliationConfirmed(e.target.checked)}
                  className="rounded border-warning text-primary focus:ring-primary"
                />
                <span>I confirm and want to proceed with this import</span>
              </label>
            </div>
          )}

        {(step === 'preview' || step === 'committing' || step === 'partial' || step === 'done') && result && (
          <ImportResultSummary result={result} step={step} />
        )}

        {step === 'committing' && progress && progress.total > 1 && (
          <p className="text-muted-foreground text-xs">
            Importing in batches — {progress.done} of {progress.total} done…
          </p>
        )}
        </DialogBody>

        <DialogFooter>
          {step === 'mapping' && (
            <Button onClick={handleApplyMapping} disabled={!mappingComplete}>
              Preview with these columns
            </Button>
          )}
          {step === 'preview' && (
            <Button onClick={handleConfirm} disabled={!canConfirm}>
              Confirm Import ({(result?.validCount ?? 0) + (result?.enrichedCount ?? 0)} rows)
            </Button>
          )}
          {step === 'committing' && <Button disabled>Importing…</Button>}
          {step === 'partial' && <Button onClick={handleRetryRemaining}>Retry remaining rows</Button>}
          {step === 'done' && <Button onClick={onClose}>Close</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
