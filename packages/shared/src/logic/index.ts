// Pure calculation functions land here in Phase 2/3 (portfolio P&L, goal
// progress %, cashbook net balance, FD/gold derived values) — see RULES.md §13.
// Each function gets a unit test in the same folder before it's considered done.

export * from './investment';
export * from './goals';
export * from './cashbook';
export * from './assets';
export * from './netWorth';
export * from './budget';
export * from './financialEssentials';
export * from './csvParserHelpers';
export * from './csvImport';
export { parseAmount } from './csvParserHelpers';
export * from './recurring';
export * from './institutions';
export * from './columnHeuristics';
export * from './bankStatementImport';
export * from './brokerImport';
export * from './priceRefresh';
export * from './fx';
export * from './entitlements';
export * from './importConfidence';
export * from './stockFundamentals';
export * from './stocks';
export * from './calculators';
export * from './calendar';
export * from './insights';
export * from './taxLossHarvesting';
export * from './portfolioSegmentation';
export * from './institutionSchemas';
export * from './capitalGains';
export * from './xirr';
export * from './dividendDetection';
export * from './orblingMoodMachine';
export * from './investmentMirroring';
export * from './cashbookMirroring';
export * from './operationalTransactions';
export * from './chargesAndFees';
export * from './nlpParser';
export * from './aiRateLimit';
export * from './quickAddParser';
export * from './quickAddLLM';
export * from './quickAddPipeline';
export * from './colorPalette';



