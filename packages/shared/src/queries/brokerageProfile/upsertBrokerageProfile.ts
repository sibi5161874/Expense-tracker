import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types';
import type { BrokerageProfileInput } from '../../schemas';

export async function upsertBrokerageProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  profile: BrokerageProfileInput
) {
  const { data, error } = await supabase
    .from('brokerage_profiles')
    .upsert(
      {
        user_id: userId,
        broker_name: profile.broker_name,
        client_id: profile.client_id ?? null,
        broker_account_id: profile.broker_account_id,
        settlement_account_id: profile.settlement_account_id,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,broker_name,client_id',
      }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}
