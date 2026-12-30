import type {Session, User} from '@supabase/supabase-js';
import type {AuthResult, SignUpClientInput, UserProfile} from './types';

export function registrationOptions(input: SignUpClientInput, origin: string) {
  return {
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        whatsapp: input.whatsapp.trim(),
        // A UI hint only. The server verifies the identity and pending receipt.
        signup_source: 'harpia-public-v1',
      },
      emailRedirectTo: origin + '/cliente',
    },
  };
}

export function registrationResult(user: User | null, session: Session | null): AuthResult {
  if (!user || (!session && user.identities?.length === 0) || (session && session.user.id !== user.id)) {
    return {ok:false, message:'Confira seu e-mail e tente entrar ou recuperar seu acesso.'};
  }
  return session
    ? {ok:true, needsEmailConfirmation:false}
    : {ok:true, needsEmailConfirmation:true, message:'Confirme o cadastro pelo link enviado ao seu e-mail. Depois, entre com sua senha. Seu atendimento será vinculado no primeiro acesso.'};
}

export function signupClientId(session: Session | null, profile: UserProfile | null) {
  const user = session?.user;
  if (!user || !user.email_confirmed_at || user.user_metadata?.signup_source !== 'harpia-public-v1') return null;
  if (profile?.id !== user.id || !profile.is_active || profile.account_type !== 'client') return null;
  return user.id;
}

export async function synchronizeSignup(
  clientId: string,
  session: Session | null,
  invoke: (headers: Record<string,string>) => Promise<{data: unknown; error: unknown}>,
): Promise<boolean> {
  if (!session || session.user.id !== clientId || !session.user.email_confirmed_at || !session.access_token) return false;
  try {
    const {data,error} = await invoke({
      Authorization: 'Bearer ' + session.access_token,
      'x-harpia-signup': 'sync',
    });
    if (error || !data || typeof data !== 'object') return false;
    return 'ok' in data && data.ok === true && 'state' in data && data.state === 'linked';
  } catch {
    return false;
  }
}
