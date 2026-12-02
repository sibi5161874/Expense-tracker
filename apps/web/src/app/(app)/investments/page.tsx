'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Download, UploadCloud, Landmark, Pencil, Trash2, TrendingUp } from 'lucide-react';
import { useInvestmentLog } from '@/hooks/useInvestmentLog';
import { useHoldings } from '@/hooks/useHoldings';
import { useAccounts } from '@/hooks/useAccounts';
import { useEntitlements } from '@/hooks/useEntitlements';
import { InvestmentForm } from '@/components/InvestmentForm';
import { ImportDialog } from '@/components/shared/ImportDialog';
import { BrokerImportDialog } from '@/components/shared/BrokerImportDialog';
import { InstitutionLogo } from '@/components/shared/InstitutionLogo';
import { ProLockedButton } from '@/components/shared/ProGate';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable, type DataTableColumn, type DataTableFilter, type SortDirection } from '@/components/shared/DataTable';
import { InvestmentLogCalendarView } from '@/components/investments/InvestmentLogCalendarView';
import { useConfirmDelete } from '@/hooks/useConfirmDelete';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { AmountText } from '@/components/shared/AmountText';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/QueryState';
import { EmptyState } from '@/components/shared/EmptyState';
import { AdBanner } from '@/components/shared/AdBanner';
import { investmentActionTone } from '@/lib/badgeTones';
import { downloadCsvTemplate } from '@/lib/downloadCsvTemplate';
import { useTranslation } from '@/contexts/LocaleContext';
import { INVESTMENT_LOG_TEMPLATE_COLUMNS, INVESTMENT_LOG_TEMPLATE_EXAMPLE_ROW } from '@repo/shared';
import { formatDisplayDate } from '@repo/shared/utils';
import type { getInvestmentLog } from '@repo/shared/queries/investmentLog';

type InvestmentLogEntry = NonNullable<Awaited<ReturnType<typeof getInvestmentLog>>>[number];

const ACTIONS = ['BUY', 'SELL', 'SIP', 'DIVIDEND', 'BONUS', 'SPLIT', 'FEE'];

export default function InvestmentsPage() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [startDate, setStartDate] = useState<string | undefined>(undefined);
  const [endDate, setEndDate] = useState<string | undefined>(undefined);
  const [accountId, setAccountId] = useState('');
  const [sort, setSort] = useState<{ columnId: string; direction: SortDirection } | null>(null);
  const [view, setView] = useState<'table' | 'calendar'>('table');
  const [showForm, setShowForm] = useState(false);
  // Issue #19: these were two independent booleans — nothing stopped both from being true at
  // once, which would mount both ImportDialog and BrokerImportDialog's Radix overlays
  // simultaneously (doubled backdrop, a focus trap on whichever mounted second). A single
  // union guarantees only one import-type dialog is ever open.
  const [activeImportModal, setActiveImportModal] = useState<'csv' | 'broker' | null>(null);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentLogEntry | null>(null);
  const { data: accounts } = useAccounts();
  const {
    data: investments,
    isLoading,
    error,
    totalCount,
    createInvestmentLog,
    createInvestmentLogsBulk,
    deleteInvestmentLog,
    deleteInvestmentLogBulk,
    isDeleting,
  } = useInvestmentLog({
    page,
    pageSize,
    search: search || undefined,
    action: actionFilter ? (actionFilter as InvestmentLogEntry['action']) : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    accountId: accountId || undefined,
    sortBy: sort ? (sort.columnId as 'date' | 'quantity' | 'price') : undefined,
    sortAscending: sort ? sort.direction === 'asc' : undefined,
  });
  const { hasFeature } = useEntitlements();
  const { t } = useTranslation();
  const { data: holdingRows } = useHoldings();
  const nameBySymbol = new Map((holdingRows ?? []).filter((h) => h.display_name).map((h) => [h.symbol, h.display_name!]));

  function goToUpgrade() {
    toast.info('Native broker import is a Pro feature — start your free trial to unlock it.');
    router.push('/settings?tab=billing');
  }

  const [pendingBulkDelete, setPendingBulkDelete] = useState<{ ids: string[]; clear: () => void } | null>(null);
  const handleEdit = useCallback((investment: InvestmentLogEntry) => setEditingInvestment(investment), []);

  const toInvestmentLogInput = useCallback(
    (investment: InvestmentLogEntry) => ({
      date: investment.date,
      symbol: investment.symbol,
      exchange: investment.exchange,
      action: investment.action,
      quantity: investment.quantity,
      price: investment.price,
      fees: investment.fees,
      bonus_split_extra_units: investment.bonus_split_extra_units ?? undefined,
      linked_account_id: investment.linked_account_id,
      asset_type: investment.asset_type,
      notes: investment.notes ?? undefined,
    }),
    []
  );

  const handleDeleteWithUndo = useCallback(
    (investment: InvestmentLogEntry) => {
      deleteInvestmentLog(investment.id);
      toast(t('toast.investment.deleted'), {
        duration: 6000,
        action: {
          label: t('common.undo'),
          onClick: () => {
            createInvestmentLog(toInvestmentLogInput(investment)).catch(() =>
              toast.error(t('toast.investment.restoreFailed'))
            );
          },
        },
      });
    },
    [deleteInvestmentLog, createInvestmentLog, toInvestmentLogInput, t]
  );

  const { requestDelete, dialog } = useConfirmDelete(
    (id: string) => {
      const investment = investments?.find((i) => i.id === id);
      if (investment) handleDeleteWithUndo(investment);
    },
    t('confirm.deleteInvestment.title'),
    t('common.undoableForSeconds')
  );
  const closeForm = useCallback(() => {
    setShowForm(false);
    setEditingInvestment(null);
  }, []);

  const columns: DataTableColumn<InvestmentLogEntry>[] = [
    { id: 'date', header: 'Date', cell: (i) => <span className="text-muted-foreground tabular-nums whitespace-nowrap">{formatDisplayDate(i.date)}</span>, sortValue: (i) => i.date },
    {
      id: 'symbol',
      header: 'Symbol',
      cell: (i) => {
        const name = nameBySymbol.get(i.symbol);
        return name ? (
          <span>
            <span className="font-medium">{name}</span>
            <span className="text-muted-foreground block text-xs">{i.symbol}</span>
          </span>
        ) : (
          <span className="font-medium">{i.symbol}</span>
        );
      },
    },
    { id: 'action', header: 'Action', cell: (i) => <StatusBadge tone={investmentActionTone(i.action)}>{i.action}</StatusBadge> },
    {
      id: 'quantity',
      header: 'Quantity',
      className: 'text-right tabular-nums',
      cell: (i) => i.quantity,
      sortValue: (i) => i.quantity,
    },
    {
      id: 'price',
      header: 'Price',
      className: 'text-right',
      cell: (i) => <AmountText value={i.price} colorBySign={false} />,
      sortValue: (i) => i.price,
    },
    {
      id: 'total',
      header: 'Total',
      className: 'text-right',
      cell: (i) => <AmountText value={i.quantity * i.price + (i.fees || 0)} colorBySign={false} />,
    },
    {
      id: 'account',
      header: 'Account',
      cell: (i) =>
        i.linked_account ? (
          <div className="flex items-center gap-1.5">
            <InstitutionLogo name={i.linked_account.name} className="size-4 shrink-0 rounded-sm" />
            <span className="truncate">{i.linked_account.name}</span>
          </div>
        ) : (
          '-'
        ),
    },
  ];

  const accountFilterOptions = useMemo(
    () => (accounts ?? []).map((a) => ({ label: `${a.name} (${a.type})`, value: a.id })),
    [accounts]
  );
  const accountItemsMap = useMemo(
    () => Object.fromEntries((accounts ?? []).map((a) => [a.id, `${a.name} (${a.type})`])),
    [accounts]
  );

  const filters: DataTableFilter<InvestmentLogEntry>[] = useMemo(
    () => [
      { id: 'action', label: 'Action', options: ACTIONS.map((a) => ({ label: a, value: a })), getValue: (i) => i.action },
      {
        id: 'account',
        label: 'Account',
        options: accountFilterOptions,
        items: accountItemsMap,
        getValue: (i) => i.linked_account_id ?? '',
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
            <h1 className="font-display text-xl font-semibold tracking-tight">Investment Log</h1>
            <p className="text-muted-foreground text-xs">Buy, sell, SIP &amp; dividend events</p>
          </div>
          <ToggleGroup
            value={view}
            onValueChange={(v) => setView(v as 'table' | 'calendar')}
            size="sm"
            aria-label="Investment log view mode"
            className="shrink-0"
          >
            <ToggleGroupItem value="table">Table</ToggleGroupItem>
            <ToggleGroupItem value="calendar">Calendar</ToggleGroupItem>
          </ToggleGroup>
        </div>

        {/* Row 2: Add Investment Primary + Compact Icon Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setShowForm(true)}
            className="btn-lit-edge flex-1 h-10 rounded-xl font-medium"
          >
            <Plus className="size-4 mr-1.5" />
            Add Investment
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-10 shrink-0 rounded-xl"
            onClick={() => setActiveImportModal('csv')}
            title="Import CSV"
            aria-label="Import CSV"
          >
            <UploadCloud className="size-4" />
          </Button>
          {hasFeature('brokerImport') ? (
            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0 rounded-xl"
              onClick={() => setActiveImportModal('broker')}
              title="Import from Broker"
              aria-label="Import from Broker"
            >
              <Landmark className="size-4" />
            </Button>
          ) : (
            <Button
              variant="outline"
              size="icon"
              className="size-10 shrink-0 rounded-xl text-muted-foreground"
              onClick={goToUpgrade}
              title="Import from Broker (Pro)"
              aria-label="Import from Broker (Pro)"
            >
              <Landmark className="size-4" />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            className="size-10 shrink-0 rounded-xl"
            onClick={() =>
              downloadCsvTemplate(
                'investment-log-template.csv',
                INVESTMENT_LOG_TEMPLATE_COLUMNS,
                INVESTMENT_LOG_TEMPLATE_EXAMPLE_ROW
              )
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
          title="Investment Log"
          description="Every buy, sell, SIP, dividend, bonus, and split event."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsvTemplate(
                    'investment-log-template.csv',
                    INVESTMENT_LOG_TEMPLATE_COLUMNS,
                    INVESTMENT_LOG_TEMPLATE_EXAMPLE_ROW
                  )
                }
              >
                <Download className="size-4" />
                Download Template
              </Button>
              <Button variant="outline" size="sm" onClick={() => setActiveImportModal('csv')}>
                <UploadCloud className="size-4" />
                Import CSV
              </Button>
              {hasFeature('brokerImport') ? (
                <Button variant="outline" size="sm" onClick={() => setActiveImportModal('broker')}>
                  <Landmark className="size-4" />
                  Import from Broker
                </Button>
              ) : (
                <ProLockedButton
                  label="Import from Broker"
                  icon={<Landmark className="size-4" />}
                  onUpgradeClick={goToUpgrade}
                  size="sm"
                />
              )}
              <Button onClick={() => setShowForm(true)}>
                <Plus className="size-4" />
                Add Investment
              </Button>
            </div>
          }
        />

        <div className="mb-4 flex justify-end">
          <ToggleGroup
            value={view}
            onValueChange={(v) => setView(v as 'table' | 'calendar')}
            size="sm"
            aria-label="Investment log view mode"
          >
            <ToggleGroupItem value="table">Table</ToggleGroupItem>
            <ToggleGroupItem value="calendar">Calendar</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {view === 'calendar' ? (
        <InvestmentLogCalendarView />
      ) : error ? (
        <ErrorState error={error} />
      ) : !isLoading && investments?.length === 0 && page === 0 && !search && !actionFilter ? (
        <EmptyState
          icon={TrendingUp}
          title="No investment entries yet"
          description="Track your stock trades, mutual funds, SIPs, and dividends to view your portfolio analytics."
          adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_EMPTY}
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="size-4" />
              Add Investment
            </Button>
          }
        />
      ) : (
        <>
        <DataTable
          data={investments}
          isLoading={isLoading}
          columns={columns}
          getRowId={(i) => i.id}
          searchPlaceholder="Search symbol, account…"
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
          filterValues={{ action: actionFilter, account: accountId }}
          onFilterChange={(filterId, value) => {
            if (filterId === 'action') setActionFilter(value);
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
          rowActions={(i) => (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground size-8"
                onClick={() => handleEdit(i)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive size-8"
                onClick={() => requestDelete(i.id)}
                disabled={isDeleting}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          )}
          emptyMessage="No investments found. Add your first investment to get started."
          page={page}
          onPageChange={setPage}
          hasNextPage={!!investments && investments.length >= pageSize}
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

      {(showForm || editingInvestment) && (
        <InvestmentForm
          onSuccess={closeForm}
          onCancel={closeForm}
          editing={
            editingInvestment
              ? {
                  id: editingInvestment.id,
                  date: editingInvestment.date,
                  symbol: editingInvestment.symbol,
                  exchange: editingInvestment.exchange,
                  action: editingInvestment.action,
                  quantity: editingInvestment.quantity,
                  price: editingInvestment.price,
                  fees: editingInvestment.fees,
                  bonus_split_extra_units: editingInvestment.bonus_split_extra_units ?? undefined,
                  linked_account_id: editingInvestment.linked_account_id,
                  asset_type: editingInvestment.asset_type,
                  notes: editingInvestment.notes ?? undefined,
                }
              : undefined
          }
        />
      )}

      {activeImportModal === 'csv' && (
        <ImportDialog
          apiPath="/api/import/investment-log"
          entityLabel="investment log"
          invalidateQueryKeys={[
            ['investmentLog'],
            ['allInvestmentLog'],
            ['holdings'],
            ['transactions'],
            ['transactionsCount'],
            ['accounts'],
            ['monthlyOverview'],
            ['monthlyTransactionSummary'],
            ['netWorth'],
          ]}
          onClose={() => setActiveImportModal(null)}
          onDownloadTemplate={() =>
            downloadCsvTemplate(
              'investment-log-template.csv',
              INVESTMENT_LOG_TEMPLATE_COLUMNS,
              INVESTMENT_LOG_TEMPLATE_EXAMPLE_ROW
            )
          }
          switchToBrokerImport={hasFeature('brokerImport') ? () => setActiveImportModal('broker') : undefined}
        />
      )}

      {activeImportModal === 'broker' && (
        <BrokerImportDialog onClose={() => setActiveImportModal(null)} />
      )}

      {dialog}
      <ConfirmDialog
        open={pendingBulkDelete !== null}
        onOpenChange={(open) => !open && setPendingBulkDelete(null)}
        title={t('confirm.deleteInvestmentsCount.title', { count: pendingBulkDelete?.ids.length ?? 0 })}
        description={t('common.cannotBeUndone')}
        isConfirming={isDeleting}
        onConfirm={async () => {
          if (pendingBulkDelete) {
            const { ids, clear } = pendingBulkDelete;
            const deletedRows = (investments ?? []).filter((i) => ids.includes(i.id));
            await deleteInvestmentLogBulk(ids);
            clear();
            toast(t('toast.investmentsCount.deleted', { count: deletedRows.length }), {
              duration: 6000,
              action: {
                label: t('common.undo'),
                onClick: () => {
                  createInvestmentLogsBulk(deletedRows.map(toInvestmentLogInput)).catch(() =>
                    toast.error(t('toast.investments.restoreFailed'))
                  );
                },
              },
            });
          }
          setPendingBulkDelete(null);
        }}
      />
    </div>
  );
}
