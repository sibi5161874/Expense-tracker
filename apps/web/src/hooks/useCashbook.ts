import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import {
  getCashbook,
  getCashbookCount,
  getCashbookSummary,
  getCashbookForDedup,
  createCashbook,
  createCashbookBulk,
  updateCashbook,
  deleteCashbook,
  deleteCashbookBulk,
  deleteCashbookByCounterparty,
  CASHBOOK_PAGE_SIZE,
} from '@repo/shared/queries/cashbook';
import type { CashbookInput } from '@repo/shared/schemas';
import { STALE_TIME_SHORT } from '@/lib/queryStaleTimes';
import { useAccounts } from '@/hooks/useAccounts';
import { invalidateBalanceSensitiveQueries } from '@/lib/invalidateBalanceSensitiveQueries';

/** Removes rows with the given ids from every cached `['cashbook', userId, ...]` page —
 * shared by both the single and bulk delete mutations' optimistic update. */
function removeFromCashbookCache(old: unknown, ids: Set<string>) {
  return Array.isArray(old) ? old.filter((row) => !ids.has(row.id)) : old;
}

export function useCashbook(
  opts: {
    counterparty?: string;
    startDate?: string;
    endDate?: string;
    accountId?: string;
    page?: number;
    pageSize?: number;
    flow?: 'Gave' | 'Received';
    search?: string;
    sortBy?: 'date' | 'amount';
    sortAscending?: boolean;
  } = {}
) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  // Same reasoning as useTransactions: resolve an account-name search match to ids
  // client-side (accounts are a small, already-cached list) rather than an embedded-table OR
  // filter, which PostgREST can only do via an inner join that would drop every row with no
  // account set.
  const { data: allAccounts } = useAccounts();
  const search = opts.search?.trim();
  const accountIds = useMemo(() => {
    if (!search) return undefined;
    const q = search.toLowerCase();
    const ids = (allAccounts ?? []).filter((a) => a.name.toLowerCase().includes(q)).map((a) => a.id);
    return ids.length > 0 ? ids : undefined;
  }, [search, allAccounts]);

  const searchOpts = { ...opts, search, accountIds };

  const query = useQuery({
    queryKey: ['cashbook', userId, searchOpts],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbook(supabase, userId, searchOpts);
    },
    enabled: !!userId,
    staleTime: STALE_TIME_SHORT,
  });

  // Kept separate from the row query above (a `head: true` count-only request) so paginated
  // views can render "Page X of Y" without adding a count to every page's payload.
  const countQuery = useQuery({
    queryKey: ['cashbookCount', userId, opts.counterparty, opts.startDate, opts.endDate, opts.accountId, opts.flow, search, accountIds],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbookCount(supabase, userId, {
        counterparty: opts.counterparty,
        startDate: opts.startDate,
        endDate: opts.endDate,
        accountId: opts.accountId,
        flow: opts.flow,
        search,
        accountIds,
      });
    },
    enabled: !!userId,
    staleTime: STALE_TIME_SHORT,
  });

  const summaryQuery = useQuery({
    queryKey: ['cashbookSummary', userId],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbookSummary(supabase, userId);
    },
    enabled: !!userId,
    staleTime: STALE_TIME_SHORT,
  });

  const createMutation = useMutation({
    mutationFn: (data: CashbookInput) => {
      if (!userId) throw new Error('User not authenticated');
      return createCashbook(supabase, userId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  const createBulkMutation = useMutation({
    mutationFn: (rows: CashbookInput[]) => {
      if (!userId) throw new Error('User not authenticated');
      return createCashbookBulk(supabase, userId, rows);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CashbookInput> }) => {
      if (!userId) throw new Error('User not authenticated');
      return updateCashbook(supabase, userId, id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      return deleteCashbook(supabase, userId, id);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['cashbook', userId], exact: false });
      const previous = queryClient.getQueriesData({ queryKey: ['cashbook', userId], exact: false });
      const ids = new Set([id]);
      queryClient.setQueriesData({ queryKey: ['cashbook', userId], exact: false }, (old) =>
        removeFromCashbookCache(old, ids)
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  const deleteBulkMutation = useMutation({
    mutationFn: (ids: string[]) => {
      if (!userId) throw new Error('User not authenticated');
      return deleteCashbookBulk(supabase, userId, ids);
    },
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: ['cashbook', userId], exact: false });
      const previous = queryClient.getQueriesData({ queryKey: ['cashbook', userId], exact: false });
      const idSet = new Set(ids);
      queryClient.setQueriesData({ queryKey: ['cashbook', userId], exact: false }, (old) =>
        removeFromCashbookCache(old, idSet)
      );
      return { previous };
    },
    onError: (_err, _ids, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  const deleteCounterpartyMutation = useMutation({
    mutationFn: async (counterparty: string) => {
      if (!userId) throw new Error('User not authenticated');
      await deleteCashbookByCounterparty(supabase, userId, counterparty);
      await supabase.from('contacts').delete().eq('user_id', userId).eq('name', counterparty);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookCount', userId] });
      queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
      queryClient.invalidateQueries({ queryKey: ['contacts', userId] });
      invalidateBalanceSensitiveQueries(queryClient, userId);
    },
  });

  return {
    ...query,
    summary: summaryQuery.data,
    totalCount: countQuery.data,
    pageSize: opts.pageSize ?? CASHBOOK_PAGE_SIZE,
    createCashbook: createMutation.mutateAsync,
    createCashbookBulk: createBulkMutation.mutateAsync,
    updateCashbook: updateMutation.mutateAsync,
    deleteCashbook: deleteMutation.mutate,
    deleteCashbookBulk: deleteBulkMutation.mutateAsync,
    deleteCounterparty: deleteCounterpartyMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending || deleteBulkMutation.isPending || deleteCounterpartyMutation.isPending,
  };
}

/** Unpaginated fetch (date/counterparty/amount/flow only) for the calendar view's per-day
 * grouping — the same lightweight shape import-dedup already uses, not a new query. */
export function useAllCashbook() {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  return useQuery({
    queryKey: ['allCashbook', userId],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbookForDedup(supabase, userId);
    },
    enabled: !!userId,
    staleTime: STALE_TIME_SHORT,
  });
}
