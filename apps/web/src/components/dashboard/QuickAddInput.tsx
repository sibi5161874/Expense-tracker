'use client';

import { useState } from 'react';
import { Sparkles, ArrowRight, CornerDownLeft, Receipt, Users, TrendingUp } from 'lucide-react';
import { useQuickAdd } from '@repo/shared/hooks';
import type { ParseResult } from '@repo/shared/schemas';
import { useCategories } from '@/hooks/useCategories';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getStoredGroqKey, getStoredGroqModel } from '@/lib/groqStorage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TransactionForm } from '@/components/TransactionForm';
import { CashbookForm } from '@/components/CashbookForm';
import { InvestmentForm } from '@/components/InvestmentForm';
import type { QuickAddParseHintsProps } from '@/components/shared/QuickAddParseHints';
import { cn } from '@/lib/utils';
import type { TransactionInput, CashbookInput, InvestmentLogInput } from '@repo/shared/schemas';

interface QuickAddInputProps {
  onSuccess?: () => void;
  className?: string;
}

function toParseHints(result: ParseResult): QuickAddParseHintsProps {
  return {
    sourceText: result.sourceText,
    ambiguities: result.ambiguities,
    usedLLM: result.source === 'merged',
    reasoning: result.reasoning,
  };
}

function toTransactionPrefill(result: ParseResult, categories: Array<{ id: string; name: string }> | undefined): Partial<TransactionInput> {
  const { candidate } = result;
  const catLower = candidate.category?.toLowerCase();
  const matched = catLower
    ? categories?.find((c) => c.name.toLowerCase().includes(catLower) || catLower.includes(c.name.toLowerCase()))
    : undefined;

  return {
    type: candidate.type === 'income' ? 'Income' : candidate.type === 'transfer' ? 'Transfer' : 'Expense',
    amount: candidate.amount,
    category_id: matched?.id,
    notes: candidate.description,
    date: candidate.date,
  };
}

function toInvestmentPrefill(result: ParseResult): Partial<InvestmentLogInput> {
  const { candidate } = result;
  return {
    action: candidate.action ?? 'BUY',
    asset_type: 'Stock',
    symbol: candidate.symbol,
    quantity: candidate.quantity,
    price: candidate.price,
    date: candidate.date,
  };
}

function toCashbookPrefill(result: ParseResult): Partial<CashbookInput> {
  const { candidate } = result;
  return {
    flow: candidate.flow ?? 'Gave',
    amount: candidate.amount,
    counterparty: candidate.counterparty,
    notes: candidate.description,
    date: candidate.date,
  };
}

export function QuickAddInput({ onSuccess, className }: QuickAddInputProps) {
  const [text, setText] = useState('');
  const { data: categories } = useCategories();
  const isOnline = useOnlineStatus();

  const { parse, result, reset } = useQuickAdd({
    isOnline,
    getApiKey: () => getStoredGroqKey() ?? undefined,
    model: getStoredGroqModel(),
  });

  const activeModal: 'transaction' | 'cashbook' | 'investment' | null = !result
    ? null
    : result.kind === 'cashbook'
      ? 'cashbook'
      : result.kind === 'investment'
        ? 'investment'
        : 'transaction';

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    parse(trimmed);
    setText('');
  };

  const handleClose = () => {
    reset();
  };

  const handleFormSuccess = () => {
    handleClose();
    onSuccess?.();
  };

  return (
    <>
      <div
        className={cn(
          'glass-surface rounded-2xl border border-border/80 p-3 sm:p-4 transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20',
          className
        )}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-4 motion-safe:animate-pulse" />
            </div>

            <div className="relative min-w-0 flex-1">
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder='Type "Spent 30 on coffee today", "Gave 500 to Rahul", "Bought 10 RELIANCE at 2500"...'
                className="h-10 border-0 bg-transparent px-1 text-sm sm:text-base font-normal placeholder:text-muted-foreground/70 focus-visible:ring-0 shadow-none"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={!text.trim()}
              className="gap-1.5 rounded-xl font-medium px-3 sm:px-4 shrink-0 transition-transform active:scale-95"
            >
              <span>Add</span>
              <CornerDownLeft className="hidden sm:inline size-3.5 opacity-70" />
              <ArrowRight className="sm:hidden size-3.5" />
            </Button>
          </div>

          {/* Context helper chips showing supported domains */}
          <div className="flex flex-wrap items-center gap-1.5 pl-1 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground/70">Quick Add:</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-1.5 py-0.5">
              <Receipt className="size-3 text-emerald-500" />
              Expenses & Income
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-1.5 py-0.5">
              <Users className="size-3 text-blue-500" />
              Cashbook (Gave / Got)
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-1.5 py-0.5">
              <TrendingUp className="size-3 text-purple-500" />
              Investments (Stocks / SIP)
            </span>
          </div>
        </form>
      </div>

      {/* Pre-filled Modals — never auto-saved; user reviews & confirms. Keyed by the
          result's source so a late-arriving Groq refinement remounts the form with the
          improved defaults instead of silently patching a form the user may have already
          started editing. */}
      {activeModal === 'transaction' && result && (
        <TransactionForm
          key={result.source}
          initialValues={toTransactionPrefill(result, categories)}
          parseHints={toParseHints(result)}
          onSuccess={handleFormSuccess}
          onCancel={handleClose}
        />
      )}

      {activeModal === 'cashbook' && result && (
        <CashbookForm
          key={result.source}
          initialValues={toCashbookPrefill(result)}
          parseHints={toParseHints(result)}
          onSuccess={handleFormSuccess}
          onCancel={handleClose}
        />
      )}

      {activeModal === 'investment' && result && (
        <InvestmentForm
          key={result.source}
          initialValues={toInvestmentPrefill(result)}
          parseHints={toParseHints(result)}
          onSuccess={handleFormSuccess}
          onCancel={handleClose}
        />
      )}
    </>
  );
}
