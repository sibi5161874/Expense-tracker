'use client';

import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Download, UploadCloud, Pencil, Trash2, BookOpen } from 'lucide-react';
import { useCashbook } from '@/hooks/useCashbook';
import { useAccounts } from '@/hooks/useAccounts';
import { CashbookForm } from '@/components/CashbookForm';
import { CounterpartySummaryCard } from '@/components/cashbook/CounterpartySummaryCard';
import { ImportDialog } from '@/components/shared/ImportDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable, type DataTableColumn, type DataTableFilter, type SortDirection } from '@/components/shared/DataTable';
import { CashbookCalendarView } from '@/components/cashbook/CashbookCalendarView';
import { useConfirmDelete } from '@/hooks/useConfirmDelete';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { AmountText } from '@/components/shared/AmountText';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/QueryState';
import { EmptyState } from '@/components/shared/EmptyState';
import { AdBanner } from '@/components/shared/AdBanner';
import { cashbookFlowTone } from '@/lib/badgeTones';
import { downloadCsvTemplate } from '@/lib/downloadCsvTemplate';
import { useTranslation } from '@/contexts/LocaleContext';
import { CASHBOOK_TEMPLATE_COLUMNS, CASHBOOK_TEMPLATE_EXAMPLE_ROW } from '@repo/shared';
import { formatDisplayDate } from '@repo/shared/utils';
import type { getCashbook } from '@repo/shared/queries/cashbook';

type CashbookEntry = NonNullable<Awaited<ReturnType<typeof getCashbook>>>[number];

export default function CashbookPage() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [flowFilter, setFlowFilter] = useState('');
  const [startDate, setStartDate] = useState<string | undefined>(undefined);
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  const [accountId, setAccountId] = useState('');
  const [sort, setSort] = useState<{ columnId: string; direction: SortDirection } | null>(null);
  const [view, setView] = useState<'table' | 'calendar'>('table');
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CashbookEntry | null>(null);
  const [counterpartyToDelete, setCounterpartyToDelete] = useState<string | null>(null);

  const { data: accounts } = useAccounts();

  const {
    data: cashbook,
    summary,
    isLoading,
    error,
    totalCount,
    createCashbook,
    createCashbookBulk,
    deleteCashbook,
    deleteCashbookBulk,
    deleteCounterparty,
    isDeleting,
  } = useCashbook({
    page,
    pageSize,
    search: search || undefined,
    flow: flowFilter ? (flowFilter as 'Gave' | 'Received') : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    accountId: accountId || undefined,
    sortBy: sort ? (sort.columnId as 'date' | 'amount') : undefined,
    sortAscending: sort ? sort.direction === 'asc' : undefined,
  });

  const sortedSummaryEntries = useMemo(() => {
    if (!summary) return [];
    return Object.entries(summary).sort((a, b) => {
      const countA = a[1].transactionCount ?? 0;
      const countB = b[1].transactionCount ?? 0;
      if (countB !== countA) return countB - countA;
      const volA = (a[1].totalGiven ?? 0) + (a[1].totalReceived ?? 0);
      const volB = (b[1].totalGiven ?? 0) + (b[1].totalReceived ?? 0);
      return volB - volA;
    });
  }, [summary]);

  const [pendingBulkDelete, setPendingBulkDelete] = useState<{ ids: string[]; clear: () => void } | null>(null);
  const { t } = useTranslation();
  const handleEdit = useCallback((entry: CashbookEntry) => setEditingEntry(entry), []);

  const toCashbookInput = useCallback(
    (entry: CashbookEntry) => ({
      date: entry.date,
      counterparty: entry.counterparty,
      flow: entry.flow,
      amount: entry.amount,
      due_date: entry.due_date ?? undefined,
      account_used_id: entry.account_used_id ?? undefined,
      loan_id: entry.loan_id ?? undefined,
      notes: entry.notes ?? undefined,
    }),
    []
  );

  const handleDeleteWithUndo = useCallback(
    (entry: CashbookEntry) => {
      deleteCashbook(entry.id);
      toast(t('toast.entry.deleted'), {
        duration: 6000,
        action: {
          label: t('common.undo'),
          onClick: () => {
            createCashbook(toCashbookInput(entry)).catch(() => toast.error(t('toast.cashbook.restoreFailed')));
          },
        },
      });
    },
    [deleteCashbook, createCashbook, toCashbookInput, t]
  );

  const { requestDelete, dialog } = useConfirmDelete(
    (id: string) => {
      const entry = cashbook?.find((c) => c.id === id);
      if (entry) handleDeleteWithUndo(entry);
    },
    t('confirm.deleteEntry.title'),
    t('common.undoableForSeconds')
  );
  const closeForm = useCallback(() => {
    setShowForm(false);
    setEditingEntry(null);
  }, []);

  const columns: DataTableColumn<CashbookEntry>[] = [
    { id: 'date', header: 'Date', cell: (c) => <span className="text-muted-foreground tabular-nums whitespace-nowrap">{formatDisplayDate(c.date)}</span>, sortValue: (c) => c.date },
    { id: 'counterparty', header: 'Counterparty', cell: (c) => <span className="font-medium">{c.counterparty}</span> },
    { id: 'flow', header: 'Flow', cell: (c) => <StatusBadge tone={cashbookFlowTone(c.flow)}>{c.flow}</StatusBadge> },
    {
      id: 'amount',
      header: 'Amount',
      className: 'text-right',
      cell: (c) => <AmountText value={c.amount} colorBySign={false} />,
      sortValue: (c) => c.amount,
    },
    { id: 'dueDate', header: 'Due Date', cell: (c) => <span className="text-muted-foreground tabular-nums whitespace-nowrap">{c.due_date ? formatDisplayDate(c.due_date) : '-'}</span> },
    { id: 'account', header: 'Account', cell: (c) => c.account_used?.name ?? '-' },
  ];

  const accountFilterOptions = useMemo(
    () => (accounts ?? []).map((a) => ({ label: `${a.name} (${a.type})`, value: a.id })),
    [accounts]
  );
  const accountItemsMap = useMemo(
    () => Object.fromEntries((accounts ?? []).map((a) => [a.id, `${a.name} (${a.type})`])),
    [accounts]
  );

  const filters: DataTableFilter<CashbookEntry>[] = useMemo(
    () => [
      {
        id: 'flow',
        label: 'Flow',
        options: [
          { label: 'Gave', value: 'Gave' },
          { label: 'Received', value: 'Received' },
        ],
        getValue: (c) => c.flow,
      },
      {
        id: 'account',
        label: 'Account',
        options: accountFilterOptions,
        items: accountItemsMap,
        getValue: (c) => c.account_used_id ?? '',
      },
    ],
    [accountFilterOptions, accountItemsMap]
  );

  return (
    <div>
      {/* Mobile Top Header + Action Bar (< md:) */}
      <div className="mb-4 space-y-3 md:hidden">
        {/* Row 1: Title & View Segmented Toggle */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight">Cashbook</h1>
            <p className="text-muted-foreground text-xs">Track personal lending &amp; borrowing</p>
          </div>
          <ToggleGroup
            value={view}
            onValueChange={(v) => setView(v as 'table' | 'calendar')}
            size="sm"
            aria-label="Cashbook view mode"
            className="shrink-0"
          >
            <ToggleGroupItem value="table">Table</ToggleGroupItem>
            <ToggleGroupItem value="calendar">Calendar</ToggleGroupItem>
          </ToggleGroup>
        </div>

        {/* Row 2: Add Entry Primary + Compact Icon Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setShowForm(true)}
            className="btn-lit-edge flex-1 h-10 rounded-xl font-medium"
          >
            <Plus className="size-4 mr-1.5" />
            Add Entry
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10 shrink-0 rounded-xl"
            onClick={() => setShowImport(true)}
            title="Import CSV"
            aria-label="Import CSV"
          >
            <UploadCloud className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10 shrink-0 rounded-xl"
            onClick={() =>
              downloadCsvTemplate('cashbook-template.csv', CASHBOOK_TEMPLATE_COLUMNS, CASHBOOK_TEMPLATE_EXAMPLE_ROW)
            }
            title="Download CSV Template"
            aria-label="Download CSV Template"
          >
            <Download className="size-4" />
          </Button>
        </div>
      </div>

      {/* Desktop Header & View Toggle (>= md:) */}
      <div className="hidden md:block">
        <PageHeader
          title="Cashbook"
          description="Track personal lending and borrowing."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  downloadCsvTemplate('cashbook-template.csv', CASHBOOK_TEMPLATE_COLUMNS, CASHBOOK_TEMPLATE_EXAMPLE_ROW)
                }
              >
                <Download className="size-4" />
                Download Template
              </Button>
              <Button variant="outline" onClick={() => setShowImport(true)}>
                <UploadCloud className="size-4" />
                Import CSV
              </Button>
              <Button onClick={() => setShowForm(true)}>
                <Plus className="size-4" />
                Add Entry
              </Button>
            </div>
          }
        />

        <div className="mb-4 flex justify-end">
          <ToggleGroup
            value={view}
            onValueChange={(v) => setView(v as 'table' | 'calendar')}
            size="sm"
            aria-label="Cashbook view mode"
          >
            <ToggleGroupItem value="table">Table</ToggleGroupItem>
            <ToggleGroupItem value="calendar">Calendar</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {view === 'calendar' ? (
        <CashbookCalendarView />
      ) : error ? (
        <ErrorState error={error} />
      ) : !isLoading && cashbook?.length === 0 && page === 0 && !search && !flowFilter ? (
        <EmptyState
          icon={BookOpen}
          title="No cashbook entries yet"
          description="Track personal lending, money borrowed, or debts owed to you in one organized cashbook."
          adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_EMPTY}
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="size-4" />
              Add Cashbook Entry
            </Button>
          }
        />
      ) : (
        <>
          {sortedSummaryEntries.length > 0 && (
            <div className="mb-6 flex gap-4 overflow-x-auto pb-4 pt-1 snap-x scrollbar-thin">
              {sortedSummaryEntries.map(([counterparty, item]) => (
                <CounterpartySummaryCard
                  key={counterparty}
                  counterparty={counterparty}
                  {...item}
                  onRemove={(name) => setCounterpartyToDelete(name)}
                  isRemoving={isDeleting}
                />
              ))}
            </div>
          )}

          <DataTable
            data={cashbook}
            isLoading={isLoading}
            columns={columns}
            getRowId={(c) => c.id}
            searchPlaceholder="Search counterparty, account…"
            search={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(0);
            }}
            dateRange={{
              startDate,
              endDate,
              onDateRangeChange: ({ startDate, endDate }) => {
                setStartDate(startDate);
                setEndDate(endDate);
                setPage(0);
              },
            }}
            filters={filters}
            filterValues={{ flow: flowFilter, account: accountId }}
            onFilterChange={(filterId, value) => {
              if (filterId === 'flow') setFlowFilter(value);
              if (filterId === 'account') setAccountId(value);
              setPage(0);
            }}
            sort={sort}
            onSortChange={(next) => {
              setSort(next);
              setPage(0);
            }}
            selectable
            bulkActions={(ids, clear) => (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setPendingBulkDelete({ ids, clear })}
              >
                <Trash2 className="size-3.5" />
                Delete selected
              </Button>
            )}
            rowActions={(c) => (
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground size-8"
                  onClick={() => handleEdit(c)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive size-8"
                  onClick={() => requestDelete(c.id)}
                  disabled={isDeleting}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            )}
            emptyMessage="No cashbook entries found. Add your first entry to get started."
            page={page}
            onPageChange={setPage}
            hasNextPage={!!cashbook && cashbook.length >= pageSize}
            totalCount={totalCount}
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(0);
            }}
          />
          <div className="mt-8">
            <AdBanner slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LIST} />
          </div>
        </>
      )}

      {(showForm || editingEntry) && (
        <CashbookForm
          onSuccess={closeForm}
          onCancel={closeForm}
          editing={
            editingEntry
              ? {
                  id: editingEntry.id,
                  date: editingEntry.date,
                  counterparty: editingEntry.counterparty,
                  flow: editingEntry.flow,
                  amount: editingEntry.amount,
                  due_date: editingEntry.due_date ?? undefined,
                  account_used_id: editingEntry.account_used_id ?? undefined,
                  loan_id: editingEntry.loan_id ?? undefined,
                  notes: editingEntry.notes ?? undefined,
                }
              : undefined
          }
        />
      )}

      {showImport && (
        <ImportDialog
          apiPath="/api/import/cashbook"
          entityLabel="cashbook"
          invalidateQueryKeys={[
            ['cashbook'],
            ['cashbookSummary'],
            ['transactions'],
            ['transactionsCount'],
            ['accounts'],
            ['monthlyOverview'],
            ['monthlyTransactionSummary'],
            ['netWorth'],
          ]}
          onClose={() => setShowImport(false)}
          onDownloadTemplate={() =>
            downloadCsvTemplate('cashbook-template.csv', CASHBOOK_TEMPLATE_COLUMNS, CASHBOOK_TEMPLATE_EXAMPLE_ROW)
          }
        />
      )}

      {dialog}
      <ConfirmDialog
        open={pendingBulkDelete !== null}
        onOpenChange={(open) => !open && setPendingBulkDelete(null)}
        title={t('confirm.deleteEntriesCount.title', { count: pendingBulkDelete?.ids.length ?? 0 })}
        description={t('common.cannotBeUndone')}
        isConfirming={isDeleting}
        onConfirm={async () => {
          if (pendingBulkDelete) {
            const { ids, clear } = pendingBulkDelete;
            const deletedRows = (cashbook ?? []).filter((c) => ids.includes(c.id));
            await deleteCashbookBulk(ids);
            clear();
            toast(t('toast.entriesCount.deleted', { count: deletedRows.length }), {
              duration: 6000,
              action: {
                label: t('common.undo'),
                onClick: () => {
                  createCashbookBulk(deletedRows.map(toCashbookInput)).catch(() =>
                    toast.error(t('toast.cashbooks.restoreFailed'))
                  );
                },
              },
            });
          }
          setPendingBulkDelete(null);
        }}
      />
      <ConfirmDialog
        open={counterpartyToDelete !== null}
        onOpenChange={(open) => !open && setCounterpartyToDelete(null)}
        title={t('confirm.removeContact.title', { name: counterpartyToDelete ?? '' })}
        description={t('confirm.removeContact.description', { name: counterpartyToDelete ?? '' })}
        isConfirming={isDeleting}
        onConfirm={async () => {
          if (counterpartyToDelete) {
            try {
              await deleteCounterparty(counterpartyToDelete);
              toast.success(t('toast.contact.removed', { name: counterpartyToDelete }));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : t('toast.contact.removeFailed'));
            }
          }
          setCounterpartyToDelete(null);
        }}
      />
    </div>
  );
}
