import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { createTransaction, updateTransaction, deleteTransaction } from "@repo/shared/queries/transactions";
import { createInvestmentLog, updateInvestmentLog, deleteInvestmentLog } from "@repo/shared/queries/investmentLog";
import { createGoal, updateGoal, deleteGoal } from "@repo/shared/queries/goals";
import { createCashbook, updateCashbook, deleteCashbook } from "@repo/shared/queries/cashbook";
import { createAccount, updateAccount, deleteAccount, createCategory, updateCategory, deleteCategory } from "@repo/shared/queries/config";
import { createInsurancePolicy, updateInsurancePolicy, deleteInsurancePolicy } from "@repo/shared/queries/insurance";
import { createBudgetLimit, updateBudgetLimit, deleteBudgetLimit } from "@repo/shared/queries/budgetLimits";
import { upsertNetWorthSnapshot, updateNetWorthSnapshot, deleteNetWorthSnapshot } from "@repo/shared/queries/netWorthSnapshots";
import {
  createRecurringTransaction,
  updateRecurringTransaction,
  deleteRecurringTransaction,
} from "@repo/shared/queries/recurringTransactions";
import {
  createFixedDeposit,
  updateFixedDeposit,
  deleteFixedDeposit,
  createGold,
  updateGold,
  deleteGold,
  createLoanLiability,
  updateLoanLiability,
  deleteLoanLiability,
  createEpfAccount,
  updateEpfAccount,
  deleteEpfAccount,
  createNpsAccount,
  updateNpsAccount,
  deleteNpsAccount,
  createSsyAccount,
  updateSsyAccount,
  deleteSsyAccount,
  createSgbHolding,
  updateSgbHolding,
  deleteSgbHolding,
  createUlipPolicy,
  updateUlipPolicy,
  deleteUlipPolicy,
  createRealEstate,
  updateRealEstate,
  deleteRealEstate,
  createPpfAccount,
  updatePpfAccount,
  deletePpfAccount,
  createRecurringDeposit,
  updateRecurringDeposit,
  deleteRecurringDeposit,
  createNscCertificate,
  updateNscCertificate,
  deleteNscCertificate,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  createCryptoAsset,
  updateCryptoAsset,
  deleteCryptoAsset,
} from "@repo/shared/queries/assets";
import type {
  TransactionInput,
  InvestmentLogInput,
  GoalInput,
  CashbookInput,
  AccountInput,
  CategoryInput,
  InsurancePolicyInput,
  BudgetLimitInput,
  NetWorthSnapshotInput,
  RecurringTransactionInput,
  AssetFixedDepositInput,
  AssetGoldInput,
  AssetLoanLiabilityInput,
  AssetEpfInput,
  AssetNpsInput,
  AssetSsyInput,
  AssetSgbInput,
  AssetUlipInput,
  AssetRealEstateInput,
  AssetPpfInput,
  AssetRecurringDepositInput,
  AssetNscInput,
  AssetVehicleInput,
  AssetCryptoInput,
} from "@repo/shared/schemas";

/** One `[queryKey, create|update|remove]` registration per asset table — mirrors
 * packages/shared/src/hooks/createAssetHook.ts's own mutationKey shape exactly, so a
 * mutation paused by any of the 13 `useAssets.ts` hooks resolves to the matching fallback
 * here after a cold restart. */
function registerAssetMutationDefaults(queryClient: QueryClient) {
  const assets = [
    { key: "fixedDeposits", create: createFixedDeposit, update: updateFixedDeposit, remove: deleteFixedDeposit },
    { key: "goldAssets", create: createGold, update: updateGold, remove: deleteGold },
    { key: "loanLiabilities", create: createLoanLiability, update: updateLoanLiability, remove: deleteLoanLiability },
    { key: "epfAccounts", create: createEpfAccount, update: updateEpfAccount, remove: deleteEpfAccount },
    { key: "npsAccounts", create: createNpsAccount, update: updateNpsAccount, remove: deleteNpsAccount },
    { key: "ssyAccounts", create: createSsyAccount, update: updateSsyAccount, remove: deleteSsyAccount },
    { key: "sgbHoldings", create: createSgbHolding, update: updateSgbHolding, remove: deleteSgbHolding },
    { key: "ulipPolicies", create: createUlipPolicy, update: updateUlipPolicy, remove: deleteUlipPolicy },
    { key: "realEstate", create: createRealEstate, update: updateRealEstate, remove: deleteRealEstate },
    { key: "ppfAccounts", create: createPpfAccount, update: updatePpfAccount, remove: deletePpfAccount },
    { key: "recurringDeposits", create: createRecurringDeposit, update: updateRecurringDeposit, remove: deleteRecurringDeposit },
    { key: "nscCertificates", create: createNscCertificate, update: updateNscCertificate, remove: deleteNscCertificate },
    { key: "vehicles", create: createVehicle, update: updateVehicle, remove: deleteVehicle },
    { key: "cryptoAssets", create: createCryptoAsset, update: updateCryptoAsset, remove: deleteCryptoAsset },
  ] as const;

  type AssetInput =
    | AssetFixedDepositInput
    | AssetGoldInput
    | AssetLoanLiabilityInput
    | AssetEpfInput
    | AssetNpsInput
    | AssetSsyInput
    | AssetSgbInput
    | AssetUlipInput
    | AssetRealEstateInput
    | AssetPpfInput
    | AssetRecurringDepositInput
    | AssetNscInput
    | AssetVehicleInput
    | AssetCryptoInput;

  async function currentUserId(): Promise<string> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");
    return user.id;
  }

  for (const asset of assets) {
    queryClient.setMutationDefaults([asset.key, "create"], {
      mutationFn: async (data: AssetInput) => asset.create(supabase, await currentUserId(), data as never),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: [asset.key] }),
    });
    queryClient.setMutationDefaults([asset.key, "update"], {
      mutationFn: async ({ id, data }: { id: string; data: Partial<AssetInput> }) =>
        asset.update(supabase, await currentUserId(), id, data as never),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: [asset.key] }),
    });
    queryClient.setMutationDefaults([asset.key, "remove"], {
      mutationFn: async (id: string) => asset.remove(supabase, await currentUserId(), id),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: [asset.key] }),
    });
  }
}

/**
 * A mutation paused while offline (see QueryProvider's `networkMode: "offlineFirst"`) gets
 * persisted to AsyncStorage along with the query cache — but only its `mutationKey` and
 * variables survive serialization, not the original `mutationFn` closure from whichever
 * hook created it. If the app is force-quit and relaunched while a write is still queued,
 * there's no mounted hook to supply that closure anymore.
 *
 * `setMutationDefaults` registers a `mutationKey → mutationFn` fallback the persist client
 * uses to resume orphaned mutations after a cold start. Each entry here must produce the
 * exact same call the live hook would have made — hence reading the current user fresh via
 * `supabase.auth.getUser()` rather than closing over a userId (there's no React tree here
 * to read one from, and the session may have changed since the write was queued).
 */
export function registerOfflineMutationDefaults(queryClient: QueryClient) {
  async function currentUserId(): Promise<string> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("User not authenticated");
    return user.id;
  }

  // Transactions
  queryClient.setMutationDefaults(["createTransaction"], {
    mutationFn: async (data: TransactionInput) => createTransaction(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });
  queryClient.setMutationDefaults(["updateTransaction"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<TransactionInput> }) =>
      updateTransaction(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });
  queryClient.setMutationDefaults(["deleteTransaction"], {
    mutationFn: async (id: string) => deleteTransaction(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });

  // Investment Log
  queryClient.setMutationDefaults(["createInvestmentLog"], {
    mutationFn: async (data: InvestmentLogInput) => createInvestmentLog(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investmentLog"] }),
  });
  queryClient.setMutationDefaults(["updateInvestmentLog"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<InvestmentLogInput> }) =>
      updateInvestmentLog(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investmentLog"] }),
  });
  queryClient.setMutationDefaults(["deleteInvestmentLog"], {
    mutationFn: async (id: string) => deleteInvestmentLog(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investmentLog"] }),
  });

  // Goals
  queryClient.setMutationDefaults(["createGoal"], {
    mutationFn: async (data: GoalInput) => createGoal(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });
  queryClient.setMutationDefaults(["updateGoal"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<GoalInput> }) =>
      updateGoal(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });
  queryClient.setMutationDefaults(["deleteGoal"], {
    mutationFn: async (id: string) => deleteGoal(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });

  // Cashbook
  queryClient.setMutationDefaults(["createCashbook"], {
    mutationFn: async (data: CashbookInput) => createCashbook(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cashbook"] }),
  });
  queryClient.setMutationDefaults(["updateCashbook"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<CashbookInput> }) =>
      updateCashbook(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cashbook"] }),
  });
  queryClient.setMutationDefaults(["deleteCashbook"], {
    mutationFn: async (id: string) => deleteCashbook(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cashbook"] }),
  });

  // Accounts
  queryClient.setMutationDefaults(["createAccount"], {
    mutationFn: async (data: AccountInput) => createAccount(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["accounts"] }),
  });
  queryClient.setMutationDefaults(["updateAccount"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<AccountInput> }) =>
      updateAccount(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["accounts"] }),
  });
  queryClient.setMutationDefaults(["deleteAccount"], {
    mutationFn: async (id: string) => deleteAccount(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["accounts"] }),
  });

  // Categories
  queryClient.setMutationDefaults(["createCategory"], {
    mutationFn: async (data: CategoryInput) => createCategory(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
  queryClient.setMutationDefaults(["updateCategory"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<CategoryInput> }) =>
      updateCategory(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
  queryClient.setMutationDefaults(["deleteCategory"], {
    mutationFn: async (id: string) => deleteCategory(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });

  // Insurance Policies
  queryClient.setMutationDefaults(["createInsurancePolicy"], {
    mutationFn: async (data: InsurancePolicyInput) => createInsurancePolicy(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insurancePolicies"] }),
  });
  queryClient.setMutationDefaults(["updateInsurancePolicy"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsurancePolicyInput> }) =>
      updateInsurancePolicy(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insurancePolicies"] }),
  });
  queryClient.setMutationDefaults(["deleteInsurancePolicy"], {
    mutationFn: async (id: string) => deleteInsurancePolicy(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insurancePolicies"] }),
  });

  // Budget Limits
  queryClient.setMutationDefaults(["createBudgetLimit"], {
    mutationFn: async (data: BudgetLimitInput) => createBudgetLimit(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["budgetLimits"] }),
  });
  queryClient.setMutationDefaults(["updateBudgetLimit"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<BudgetLimitInput> }) =>
      updateBudgetLimit(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["budgetLimits"] }),
  });
  queryClient.setMutationDefaults(["deleteBudgetLimit"], {
    mutationFn: async (id: string) => deleteBudgetLimit(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["budgetLimits"] }),
  });

  // Net Worth Snapshots
  queryClient.setMutationDefaults(["takeNetWorthSnapshot"], {
    mutationFn: async (data: NetWorthSnapshotInput) => upsertNetWorthSnapshot(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["netWorthSnapshots"] }),
  });
  queryClient.setMutationDefaults(["updateNetWorthSnapshot"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<NetWorthSnapshotInput> }) =>
      updateNetWorthSnapshot(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["netWorthSnapshots"] }),
  });
  queryClient.setMutationDefaults(["deleteNetWorthSnapshot"], {
    mutationFn: async (id: string) => deleteNetWorthSnapshot(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["netWorthSnapshots"] }),
  });

  // Recurring Transactions
  queryClient.setMutationDefaults(["createRecurringTransaction"], {
    mutationFn: async (data: RecurringTransactionInput) =>
      createRecurringTransaction(supabase, await currentUserId(), data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurringTransactions"] }),
  });
  queryClient.setMutationDefaults(["updateRecurringTransaction"], {
    mutationFn: async ({ id, data }: { id: string; data: Partial<RecurringTransactionInput> }) =>
      updateRecurringTransaction(supabase, await currentUserId(), id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurringTransactions"] }),
  });
  queryClient.setMutationDefaults(["deleteRecurringTransaction"], {
    mutationFn: async (id: string) => deleteRecurringTransaction(supabase, await currentUserId(), id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurringTransactions"] }),
  });

  registerAssetMutationDefaults(queryClient);
}
