import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types';

export async function getBrokerageProfiles(
  supabase: SupabaseClient<Database>,
  userId: string,
  brokerName?: string
) {
  let query = supabase
    .from('brokerage_profiles')
    .select('*')
    .eq('user_id', userId);

  if (brokerName) {
    query = query.eq('broker_name', brokerName);
  }

  const { data, error } = await query.order('updated_at', { ascending: false });
  if (error) throw error;
  return data;
}
