import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Prepends `item` into every cached list query under `prefix` whose own key satisfies
 * `belongs` — instead of broadcasting into every cached filter/page combination regardless
 * of fit. A blanket `setQueriesData({ queryKey: prefix }, ...)` patches *every* query that
 * starts with `prefix`, including a different page, a different type filter, or an active
 * search term — so an optimistic insert for, say, an Expense bleeds into the already-cached
 * Income-filtered list until the next refetch overwrites it. `belongs` lets each caller
 * decide, from the query's own key, whether the new row actually fits there; queries that
 * don't match are left untouched and simply show the real data once their own
 * invalidate-driven refetch runs.
 */
export function insertIntoMatchingListCaches(
  queryClient: QueryClient,
  prefix: QueryKey,
  item: unknown,
  belongs: (key: QueryKey) => boolean
) {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: prefix })) {
    if (!belongs(query.queryKey)) continue;
    queryClient.setQueryData(query.queryKey, (old: unknown) => {
      if (!Array.isArray(old)) return old;
      return [item, ...old];
    });
  }
}
