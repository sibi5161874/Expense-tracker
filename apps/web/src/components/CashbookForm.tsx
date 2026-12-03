'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { cashbookSchema, type CashbookInput } from '@repo/shared/schemas';
import { buildCashbookMirrorTransaction } from '@repo/shared/logic';
import { parseSupabaseError, formatINR } from '@repo/shared/utils';
import { useAccounts } from '@/hooks/useAccounts';
import { useCashbook } from '@/hooks/useCashbook';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AmountInput } from '@/components/ui/amount-input';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { AccountSelectField } from '@/components/shared/form-fields/AccountSelectField';
import { ContactSelectField } from '@/components/shared/form-fields/ContactSelectField';
import { NotesField } from '@/components/shared/form-fields/NotesField';
import { QuickAddParseHints, type QuickAddParseHintsProps } from '@/components/shared/QuickAddParseHints';
import { useDialogState } from '@/hooks/useDialogState';

interface CashbookFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  editing?: { id: string } & CashbookInput;
  initialValues?: Partial<CashbookInput>;
  parseHints?: QuickAddParseHintsProps;
}

export function CashbookForm({ onSuccess, onCancel, editing, initialValues, parseHints }: CashbookFormProps) {
  const { open, setOpen, handleClose, handleSuccess, onOpenChangeComplete } = useDialogState({
    onSuccess,
    onCancel,
  });
  const { data: accounts } = useAccounts(true);
  const { createCashbook, updateCashbook } = useCashbook();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<CashbookInput>({
    resolver: zodResolver(cashbookSchema),
    defaultValues: editing ?? {
      flow: initialValues?.flow ?? 'Gave',
      amount: initialValues?.amount,
      counterparty: initialValues?.counterparty ?? '',
      account_used_id: initialValues?.account_used_id ?? '',
      notes: initialValues?.notes ?? '',
      date: initialValues?.date ?? new Date().toISOString().split('T')[0],
    },
  });

  // Cashbook entries mirror their cash side into a real transaction against the account used
  // (see createCashbook) — this preview surfaces that *before* saving.
  const accountUsedId = form.watch('account_used_id');
  const date = form.watch('date');
  const counterparty = form.watch('counterparty');
  const flow = form.watch('flow');
  const amount = form.watch('amount');
  const mirrorPreview = useMemo(() => {
    if (!accountUsedId || amount == null) return null;
    return buildCashbookMirrorTransaction({ date, counterparty: counterparty ?? '', flow, amount, account_used_id: accountUsedId });
  }, [accountUsedId, date, counterparty, flow, amount]);
  const accountUsedName = accounts?.find((a) => a.id === accountUsedId)?.name;

  async function onSubmit(data: CashbookInput) {
    setFormError(null);
    try {
      if (editing) {
        await updateCashbook({ id: editing.id, data });
      } else {
        await createCashbook(data);
      }
      handleSuccess();
    } catch (error) {
      setFormError(parseSupabaseError(error as Error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={onOpenChangeComplete}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit Cashbook Entry' : 'Add Cashbook Entry'}</DialogTitle>
          {parseHints && <QuickAddParseHints {...parseHints} />}
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <DialogBody>
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl>
                    <DatePicker value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ContactSelectField control={form.control} name="counterparty" label="Counterparty" />

            <FormField
              control={form.control}
              name="flow"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Flow</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Gave">Gave (they owe you)</SelectItem>
                      <SelectItem value="Received">Received (you owe them)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <AmountInput
                      {...field}
                      onChange={(e) => field.onChange(Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)}
                      value={field.value ?? ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="due_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due Date</FormLabel>
                  <FormControl>
                    <DatePicker value={field.value ?? undefined} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <AccountSelectField control={form.control} name="account_used_id" label="Account Used" accounts={accounts} />

            {mirrorPreview && accountUsedName && (
              <p className="text-muted-foreground text-xs">
                A {formatINR(mirrorPreview.amount)} {mirrorPreview.type.toLowerCase()} will be recorded in {accountUsedName}.
              </p>
            )}

            <NotesField control={form.control} name="notes" />

            {formError && <p className="text-destructive text-sm">{formError}</p>}

            </DialogBody>

            <DialogFooter className="sm:justify-stretch">
              <Button type="button" variant="outline" className="flex-1" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Save Entry'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
