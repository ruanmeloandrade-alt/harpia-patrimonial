import {recoveryIdentity} from '../auth/recovery';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// Subscribe before React mounts, including when the SDK finishes the redirect
// during the first render. Never infer a recovery from the URL itself.
let recoveryUser:string|null=null;
supabase?.auth.onAuthStateChange((event,session)=>{
  recoveryUser=recoveryIdentity(recoveryUser,event,session?.user.id);
});
export function hasRecoveryFor(id?:string) {
  return !!id && id===recoveryUser;
}
export function finishRecovery() { recoveryUser=null; }

export function requireSupabase() {
  if (!supabase) {
    throw new Error('Backend da Hárpia ainda não foi conectado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  return supabase;
}
