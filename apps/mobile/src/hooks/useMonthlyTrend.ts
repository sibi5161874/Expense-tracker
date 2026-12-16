import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSupabaseClient } from '@/hooks/useSupabaseClient';
import { getMonthlyTrend } from '@repo/shared/queries/transactions';

/** Mirrors apps/web/src/hooks/useMonthlyTrend.ts — one get_monthly_trend Postgres call
 * (RULES.md §14) instead of `n` separate full-month fetches reduced client-side. */
export function useMonthlyTrend(n = 6) {
  const { user } = useAuth();
  const userId = user?.id;
  const supabase = useSupabaseClient();

  const query = useQuery({
    queryKey: ['monthlyTrend', userId, n],
    queryFn: () => {
      if (!userId) throw new Error('User not authenticated');
      return getMonthlyTrend(supabase, userId, n);
    },
    enabled: !!userId,
    staleTime: 60_000,
  });

  // Memoized on query.data itself (not just its presence) so consumers like CashFlowBars,
  // whose entry animation re-triggers whenever this array's reference changes, don't replay
  // their "grow in" animation on every unrelated re-render of the screen that calls this hook.
  const data = useMemo(
    () =>
      (query.data ?? []).map((row) => ({
        month: row.month,
        label: new Date(`${row.month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' }),
        income: row.income,
        expense: row.expense,
      })),
    [query.data]
  );

  return { data, isLoading: query.isLoading };
}
