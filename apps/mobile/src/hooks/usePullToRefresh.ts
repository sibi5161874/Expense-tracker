import { useCallback, useRef, useState } from "react";

/**
 * Shared pull-to-refresh state with an in-flight ref guard so accidental double swipes
 * never trigger concurrent refetches or get the RefreshControl spinner stuck.
 */
export function usePullToRefresh(onRefreshFn?: () => Promise<unknown> | void) {
  const [refreshing, setRefreshing] = useState(false);
  const inFlightRef = useRef(false);

  const onRefresh = useCallback(async () => {
    if (!onRefreshFn || inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    try {
      await onRefreshFn();
    } finally {
      inFlightRef.current = false;
      setRefreshing(false);
    }
  }, [onRefreshFn]);

  return { refreshing, onRefresh };
}
