'use client';

import { useContext } from 'react';
import { useGoals } from '@/hooks/useGoals';
import { calculateProgressPct, calculateGoalStatus } from '@repo/shared/logic';
import { formatINR, formatDisplayDate } from '@repo/shared/utils';
import { ReportContainer, ReportEmbedContext } from '@/components/shared/ReportContainer';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Progress } from '@/components/ui/progress';
import { DataTable, type DataTableColumn, type DataTableFilter } from '@/components/shared/DataTable';
import { ErrorState } from '@/components/shared/QueryState';
import { ReportSkeleton } from '@/components/shared/ReportSkeleton';
import { goalStatusTone } from '@/lib/badgeTones';
import type { Goal } from '@repo/shared/types';

export function GoalProgressReport() {
  const embed = useContext(ReportEmbedContext);
  const { data: goals, isLoading, error } = useGoals();

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} />;

  const columns: DataTableColumn<Goal>[] = [
    {
      id: 'goal',
      header: 'Goal',
      cell: (g) => (
        <div>
          <span className="font-semibold text-foreground">{g.goal_name}</span>
          {g.category && <span className="text-muted-foreground block text-xs">{g.category}</span>}
        </div>
      ),
      sortValue: (g) => g.goal_name,
    },
    {
      id: 'progress',
      header: 'Progress',
      className: 'w-48 min-w-[150px]',
      cell: (g) => {
        const pct = Math.min(Math.round(calculateProgressPct(g.saved_amount, g.target_amount) * 100), 100);
        return (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{pct}%</span>
              <span>{formatINR(g.saved_amount)} of {formatINR(g.target_amount)}</span>
            </div>
            <Progress value={pct} className="h-1.5 rounded-full" />
          </div>
        );
      },
      sortValue: (g) => calculateProgressPct(g.saved_amount, g.target_amount),
    },
    { id: 'saved', header: 'Saved', className: 'text-right', cell: (g) => formatINR(g.saved_amount), sortValue: (g) => g.saved_amount },
    { id: 'target', header: 'Target', className: 'text-right', cell: (g) => formatINR(g.target_amount), sortValue: (g) => g.target_amount },
    {
      id: 'targetDate',
      header: 'Target Date',
      cell: (g) => <span className="text-muted-foreground tabular-nums whitespace-nowrap">{formatDisplayDate(g.target_date)}</span>,
      sortValue: (g) => g.target_date,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (g) => {
        const status = calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date);
        return <StatusBadge tone={goalStatusTone(status)}>{status}</StatusBadge>;
      },
    },
  ];

  const goalStatuses = Array.from(
    new Set((goals ?? []).map((g) => calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date)))
  );
  const filters: DataTableFilter<Goal>[] = [
    {
      id: 'status',
      label: 'Status',
      options: goalStatuses.map((s) => ({ label: s, value: s })),
      getValue: (g) => calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date),
    },
  ];

  return (
    <ReportContainer
      title="Goal Progress"
      description="Saved vs target for every goal."
      excelSheets={[
        {
          name: 'Goal Progress',
          rows: (goals ?? []).map((g) => ({
            Goal: g.goal_name,
            Category: g.category,
            Saved: g.saved_amount,
            Target: g.target_amount,
            'Progress %': Number((calculateProgressPct(g.saved_amount, g.target_amount) * 100).toFixed(1)),
            'Target Date': g.target_date,
            Status: calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date),
          })),
        },
      ]}
    >
      {!embed && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4">
          {goals?.map((g) => {
            const progressPct = calculateProgressPct(g.saved_amount, g.target_amount);
            const status = calculateGoalStatus(g.saved_amount, g.target_amount, g.target_date);
            return (
              <div key={g.id} className="bg-card border-border/60 rounded-xl border p-4 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">{g.goal_name}</h3>
                  <StatusBadge tone={goalStatusTone(status)}>{status}</StatusBadge>
                </div>
                <Progress value={Math.min(progressPct * 100, 100)} className="h-1.5" />
                <div className="text-muted-foreground flex justify-between text-xs">
                  <span>{formatINR(g.saved_amount)}</span>
                  <span>{formatINR(g.target_amount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DataTable
        data={goals}
        columns={columns}
        getRowId={(g) => g.id}
        searchPlaceholder="Search goal…"
        searchableText={(g) => g.goal_name}
        filters={filters}
        emptyMessage="No goals found."
      />
    </ReportContainer>
  );
}
