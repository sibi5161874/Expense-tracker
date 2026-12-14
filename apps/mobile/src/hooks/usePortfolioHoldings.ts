import { useMemo } from "react";
import { groupInvestmentsBySymbol } from "@repo/shared/logic";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";

/** Holdings grouped by symbol with live prices applied — the same numbers the Portfolio tab shows. */
export function usePortfolioHoldings() {
  const investments = useAllInvestmentLog();
  const holdingRows = useHoldings();
  const livePriceOverrides = useMemo(
    () => Object.fromEntries((holdingRows.data ?? []).map((h) => [h.symbol, h.live_price])),
    [holdingRows.data]
  );
  const holdings = useMemo(
    () => (investments.data ? groupInvestmentsBySymbol(investments.data, livePriceOverrides) : []),
    [investments.data, livePriceOverrides]
  );
  return {
    holdings,
    investments: investments.data ?? [],
    isLoading: investments.isLoading,
    error: investments.error,
    refetch: () => {
      void investments.refetch();
      void holdingRows.refetch();
    },
  };
}
