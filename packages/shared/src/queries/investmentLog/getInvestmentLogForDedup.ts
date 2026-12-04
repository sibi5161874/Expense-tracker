import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types';

/** Lightweight unpaginated fetch used only to detect duplicate rows during CSV / Broker import. */
export async function getInvestmentLogForDedup(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from('investment_log')
    .select('id, date, symbol, action, quantity, price, fees, fees_source, description, account_id, linked_account_id')
    .eq('user_id', userId)
    .limit(20000);

  if (error) throw error;
  return data;
}
