import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { getCashbook, getAllCashbook, getCashbookSummary, createCashbook, updateCashbook, deleteCashbook } from '@repo/shared/queries/cashbook';
import type { CashbookInput } from '@repo/shared/schemas';
import { invalidateBalanceSensitiveQueries } from '@/lib/invalidateBalanceSensitiveQueries';
import { insertIntoMatchingListCaches } from '@/lib/optimisticListCache';

/** Decides whether a newly-created cashbook entry belongs in one cached `['cashbook', userId,
 * ...]` query, from that query's own key — see optimisticListCache.ts. Covers both
 * `['cashbook', userId, opts]` (this hook) and the `'list'`-suffixed variant
 * (useCashbookList, added alongside pagination). */
export function cashbookBelongsInCachedQuery(key: readonly unknown[], newEntry: CashbookInput): boolean {
  if (key[0] === 'allCashbook') return true;
  if (key[2] === 'list') {
    const filters = key[3] as { flow?: string; search?: string } | undefined;
    const page = key[4] as number | undefined;
    if ((page ?? 0) !== 0) return false;
    if (filters?.search) return false;
    if (filters?.flow && filters.flow !== newEntry.flow) return false;
    return true;
  }
  const opts = key[2] as { page?: number } | undefined;
  return (opts?.page ?? 0) === 0;
}

/** Mirrors apps/web/src/hooks/useCashbook.ts. */
export function useCashbook(opts: { page?: number } = {}) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['cashbook', userId, opts],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbook(supabase, userId, opts);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  const summaryQuery = useQuery({
    queryKey: ['cashbookSummary', userId],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getCashbookSummary(supabase, userId);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['cashbook', userId] });
    queryClient.invalidateQueries({ queryKey: ['allCashbook', userId] });
    queryClient.invalidateQueries({ queryKey: ['cashbookSummary', userId] });
    invalidateBalanceSensitiveQueries(queryClient, userId);
  }

  const createMutation = useMutation({
    mutationKey: ['createCashbook'],
    mutationFn: (data: CashbookInput) => {
      if (!userId) throw new Error('User not authenticated');
      return createCashbook(supabase, userId, data);
    },
    onMutate: async (newEntry: CashbookInput) => {
      await queryClient.cancelQueries({ queryKey: ['cashbook', userId] });
      await queryClient.cancelQueries({ queryKey: ['allCashbook', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['cashbook', userId] });
      const previousAll = queryClient.getQueriesData({ queryKey: ['allCashbook', userId] });

      const optimisticItem = {
        id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        user_id: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        status: 'open',
        ...newEntry,
      };

      insertIntoMatchingListCaches(queryClient, ['cashbook', userId], optimisticItem, (key) =>
        cashbookBelongsInCachedQuery(key, newEntry)
      );
      insertIntoMatchingListCaches(queryClient, ['allCashbook', userId], optimisticItem, (key) =>
        cashbookBelongsInCachedQuery(key, newEntry)
      );

      return { previousData, previousAll };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      if (context?.previousAll) {
        context.previousAll.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationKey: ['updateCashbook'],
    mutationFn: ({ id, data }: { id: string; data: Partial<CashbookInput> }) => {
      if (!userId) throw new Error('User not authenticated');
      return updateCashbook(supabase, userId, id, data);
    },
    onMutate: async ({ id, data }: { id: string; data: Partial<CashbookInput> }) => {
      await queryClient.cancelQueries({ queryKey: ['cashbook', userId] });
      await queryClient.cancelQueries({ queryKey: ['allCashbook', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['cashbook', userId] });
      const previousAll = queryClient.getQueriesData({ queryKey: ['allCashbook', userId] });

      const patch = (old: unknown) => {
        if (!Array.isArray(old)) return old;
        return old.map((item: { id?: string }) => (item?.id === id ? { ...item, ...data } : item));
      };
      queryClient.setQueriesData({ queryKey: ['cashbook', userId] }, patch);
      queryClient.setQueriesData({ queryKey: ['allCashbook', userId] }, patch);

      return { previousData, previousAll };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      if (context?.previousAll) {
        context.previousAll.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationKey: ['deleteCashbook'],
    mutationFn: (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      return deleteCashbook(supabase, userId, id);
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['cashbook', userId] });
      await queryClient.cancelQueries({ queryKey: ['allCashbook', userId] });
      const previousData = queryClient.getQueriesData({ queryKey: ['cashbook', userId] });
      const previousAll = queryClient.getQueriesData({ queryKey: ['allCashbook', userId] });

      const patch = (old: unknown) => {
        if (!Array.isArray(old)) return old;
        return old.filter((item: { id?: string }) => item?.id !== id);
      };
      queryClient.setQueriesData({ queryKey: ['cashbook', userId] }, patch);
      queryClient.setQueriesData({ queryKey: ['allCashbook', userId] }, patch);

      return { previousData, previousAll };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
      if (context?.previousAll) {
        context.previousAll.forEach(([key, data]) => {
          queryClient.setQueryData(key, data);
        });
      }
    },
    onSettled: invalidate,
  });

  return {
    ...query,
    summary: summaryQuery.data,
    createCashbook: createMutation.mutateAsync,
    updateCashbook: updateMutation.mutateAsync,
    deleteCashbook: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

/** Unpaginated fetch for the Cashbook screen's per-person ledger — never render this as a
 * flat paginated list; see getAllCashbook's own doc comment for why. */
export function useAllCashbook() {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  return useQuery({
    queryKey: ['allCashbook', userId],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getAllCashbook(supabase, userId);
    },
    enabled: !!userId,
    staleTime: 30_000,
  });
}
