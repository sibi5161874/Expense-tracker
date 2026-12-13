import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { getTransactions, getTransactionsCount } from '@repo/shared/queries/transactions';

export type TransactionTypeFilter = 'Income' | 'Expense' | 'Transfer' | undefined;

interface Options {
  type: TransactionTypeFilter;
  search: string;
  page: number;
  pageSize: number;
}

/**
 * Server-side filtered, paginated transaction list with an exact count, mirroring web's
 * useTransactions search: the free-text term matches notes, and category/account names are
 * resolved to ids client-side (both lists are small and already cached) so PostgREST never
 * needs an embedded-table OR filter. Keys stay under ['transactions', userId] so existing
 * mutations' optimistic updates and invalidations reach this list too.
 */
export function useTransactionsList({ type, search, page, pageSize }: Options) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const term = search.trim();

  const { categoryIds, accountIds } = useMemo(() => {
    if (!term) return { categoryIds: undefined, accountIds: undefined };
    const q = term.toLowerCase();
    const matchedCategories = (categories ?? []).filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id);
    const matchedAccounts = (accounts ?? []).filter((a) => a.name.toLowerCase().includes(q)).map((a) => a.id);
    return {
      categoryIds: matchedCategories.length > 0 ? matchedCategories : undefined,
      accountIds: matchedAccounts.length > 0 ? matchedAccounts : undefined,
    };
  }, [term, categories, accounts]);

  const filters = { type, search: term || undefined, categoryIds, accountIds };

  const rows = useQuery({
    queryKey: ['transactions', userId, 'list', filters, page, pageSize],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getTransactions(supabase, userId, { ...filters, page, pageSize });
    },
    enabled: !!userId,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const count = useQuery({
    queryKey: ['transactions', userId, 'count', filters],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getTransactionsCount(supabase, userId, filters);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  return {
    data: rows.data ?? [],
    totalCount: count.data ?? rows.data?.length ?? 0,
    isLoading: rows.isLoading,
    isFetching: rows.isFetching,
    error: rows.error ?? count.error,
    refetch: async () => {
      await Promise.all([rows.refetch(), count.refetch()]);
    },
  };
}
