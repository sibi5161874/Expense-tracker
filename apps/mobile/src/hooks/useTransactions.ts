import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import {
  getTransactions,
  getMonthlyTransactionSummary,
  getMonthlyCategoryBreakdown,
  getAllTransactionsForMonth,
  getRecentExpensesForInsight,
  getTransactionsForDate,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '@repo/shared/queries/transactions';
import type { TransactionInput } from '@repo/shared/schemas';
import { invalidateBalanceSensitiveQueries } from '@/lib/invalidateBalanceSensitiveQueries';
import { insertIntoMatchingListCaches } from '@/lib/optimisticListCache';
import { isoDaysAgo } from '@/lib/transactionSheet';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Decides whether a newly-created transaction belongs in one cached `['transactions', ...]`
 * query, from that query's own key — see optimisticListCache.ts. Covers both key shapes this
 * hook family produces: `['transactions', userId, opts]` (this hook, `opts.page`/`opts.month`)
 * and `['transactions', userId, 'list', filters, page, pageSize]` (useTransactionsList.ts). */
export function transactionBelongsInCachedQuery(key: readonly unknown[], newTx: TransactionInput): boolean {
  if (key[2] === 'list') {
    const filters = key[3] as { type?: string; search?: string } | undefined;
    const page = key[4] as number | undefined;
    if ((page ?? 0) !== 0) return false;
    if (filters?.search) return false;
    if (filters?.type && filters.type !== newTx.type) return false;
    return true;
  }
  const opts = key[2] as { page?: number; month?: string } | undefined;
  if ((opts?.page ?? 0) !== 0) return false;
  if (opts?.month && newTx.date && !newTx.date.startsWith(opts.month)) return false;
  return true;
}

/** Mirrors apps/web/src/hooks/useTransactions.ts. */
export function useTransactions(opts: { month?: string; page?: number } = {}) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['transactions', userId, opts],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getTransactions(supabase, userId, opts);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  // mutationKey lets a paused (offline) mutation survive a full app restart, not just
  // backgrounding — see src/lib/mutationDefaults.ts, which registers the matching
  // "detached" mutationFn TanStack Query falls back to when resuming after a cold start.
  const createMutation = useMutation({
    mutationKey: ['createTransaction'],
    mutationFn: (data: TransactionInput) => {
      if (!userId) throw new Error('User not authenticated');
      return createTransaction(supabase, userId, data);
    },
    onMutate: async (newTx: TransactionInput) => {
      await queryClient.cancelQueries({ queryKey: ['transactions', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['transactions', userId] });

      const optimisticItem = {
        id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        user_id: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...newTx,
        category: null,
        from_account: null,
        to_account: null,
      };

      insertIntoMatchingListCaches(queryClient, ['transactions', userId], optimisticItem, (key) =>
        transactionBelongsInCachedQuery(key, newTx)
      );

      return { previousData };
    },
    onError: (_err, _newTx, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: () => invalidateBalanceSensitiveQueries(queryClient, userId),
  });

  const updateMutation = useMutation({
    mutationKey: ['updateTransaction'],
    mutationFn: ({ id, data }: { id: string; data: Partial<TransactionInput> }) => {
      if (!userId) throw new Error('User not authenticated');
      return updateTransaction(supabase, userId, id, data);
    },
    onMutate: async ({ id, data }: { id: string; data: Partial<TransactionInput> }) => {
      await queryClient.cancelQueries({ queryKey: ['transactions', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['transactions', userId] });

      queryClient.setQueriesData({ queryKey: ['transactions', userId] }, (old: unknown) => {
        if (!Array.isArray(old)) return old;
        return old.map((item: { id?: string }) => (item?.id === id ? { ...item, ...data } : item));
      });

      return { previousData };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: () => invalidateBalanceSensitiveQueries(queryClient, userId),
  });

  const deleteMutation = useMutation({
    mutationKey: ['deleteTransaction'],
    mutationFn: (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      return deleteTransaction(supabase, userId, id);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['transactions', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['transactions', userId] });

      queryClient.setQueriesData({ queryKey: ['transactions', userId] }, (old: unknown) => {
        if (!Array.isArray(old)) return old;
        return old.filter((item: { id?: string }) => item?.id !== id);
      });

      return { previousData };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: () => invalidateBalanceSensitiveQueries(queryClient, userId),
  });

  return {
    ...query,
    createTransaction: createMutation.mutateAsync,
    updateTransaction: updateMutation.mutateAsync,
    deleteTransaction: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    // True while the mutation is queued offline (see QueryProvider.tsx's mutation retry/
    // pause config) — lets the UI say "saved locally, will sync" instead of going quiet.
    isCreatePaused: createMutation.isPaused,
    isUpdatePaused: updateMutation.isPaused,
  };
}

/** Income/expense totals + category breakdown for one calendar month, computed in Postgres
 * (RULES.md §14) — mirrors apps/web/src/hooks/useTransactions.ts's useMonthlyOverview. */
export function useMonthlyOverview(month: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  const summaryQuery = useQuery({
    queryKey: ['monthlyTransactionSummary', userId, month],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getMonthlyTransactionSummary(supabase, userId, month);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  const categoryQuery = useQuery({
    queryKey: ['monthlyCategoryBreakdown', userId, month],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getMonthlyCategoryBreakdown(supabase, userId, month);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  const overview = useMemo(() => {
    const income = summaryQuery.data?.income ?? 0;
    const expense = summaryQuery.data?.expense ?? 0;
    const netSavings = income - expense;
    const savingsRate = income > 0 ? (netSavings / income) * 100 : 0;
    const categoryBreakdown = (categoryQuery.data ?? []).map((c) => ({ name: c.category_name, value: c.amount }));

    return { income, expense, netSavings, savingsRate, categoryBreakdown };
  }, [summaryQuery.data, categoryQuery.data]);

  return {
    ...overview,
    isLoading: summaryQuery.isLoading || categoryQuery.isLoading,
    error: summaryQuery.error || categoryQuery.error,
  };
}

/** Every transaction in one calendar month, row-level — for consumers that genuinely need
 * individual rows (the calendar view's per-day type flags) rather than the pre-aggregated
 * numbers useMonthlyOverview now returns. Mirrors apps/web's useTransactionsForMonth. */
export function useTransactionsForMonth(month: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  return useQuery({
    queryKey: ['transactionsForMonth', userId, month],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getAllTransactionsForMonth(supabase, userId, month);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });
}

/** Mirrors apps/web/src/hooks/useTransactions.ts's useTransactionsForDate — all of a user's
 * transactions on one exact date, with account/category joins, backing the calendar view's
 * date-detail screen. */
export function useTransactionsForDate(date: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  return useQuery({
    queryKey: ['transactionsForDate', userId, date],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getTransactionsForDate(supabase, userId, date);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });
}

/** Mirrors apps/web/src/hooks/useTransactions.ts's useRecentExpensesForInsight. */
export function useRecentExpensesForInsight() {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();
  // Same tradeoff as web's version — this only needs to be right as of whenever the hook
  // next runs for an unrelated reason, not to tick live.
  // eslint-disable-next-line react-hooks/purity -- see comment above
  const sinceDate = isoDaysAgo(Math.round(THIRTY_DAYS_MS / 86_400_000));

  return useQuery({
    queryKey: ['recentExpensesForInsight', userId, sinceDate],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getRecentExpensesForInsight(supabase, userId, sinceDate);
    },
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
}
