import type {AuthResult} from './types';

export const recoveryStorageKey = 'harpia.recovery.next';
export const recoveryRequested = 'Se houver uma conta para este e-mail, confira a caixa de entrada e o spam. Abra apenas o link mais recente, uma vez, e salve a nova senha.';

type Clock = () => number;
type StoragePort = Pick<Storage,'getItem'|'setItem'>;
type Send = (email:string, options:{redirectTo:string})=>Promise<{error:unknown}>;

export function recoveryUrl(origin: string) {
  const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return (local ? origin : 'https://crm.harpiapatrimonial.com') + '/nova-senha';
}

export function recoveryError(error: unknown) {
  const e = error as {status?:number;code?:string;message?:string;retryAfter?:number} | null;
  const retry = Number(e?.retryAfter);
  const suggested = Number.isFinite(retry) && retry > 0 ? Math.ceil(retry) : 0;
  if (e?.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(e?.message || '')) {
    return {message:'O serviço de e-mail atingiu o limite de envios. Confira o último e-mail e o spam. Se precisar de outro link, aguarde a contagem abaixo.',seconds:Math.max(3600,suggested)};
  }
  if (e?.status === 429 || e?.code === 'over_request_rate_limit' || /rate limit|after \d+ seconds/i.test(e?.message || '')) {
    return {message:'Já houve um pedido recente. Verifique sua caixa de entrada antes de solicitar outro link.',seconds:Math.max(60,suggested)};
  }
  if (e?.code === 'email_address_not_authorized' || e?.code === 'unexpected_failure') {
    return {message:'O serviço de e-mail está indisponível. Avise o suporte da Hárpia antes de solicitar outro link.',seconds:60};
  }
  return {message:'Não foi possível confirmar o envio. Confira sua conexão e a caixa de entrada antes de tentar novamente.',seconds:60};
}

export function waitLabel(seconds:number) {
  const minutes = Math.floor(seconds / 60);
  return 'Novo pedido em ' + (minutes ? minutes + ' min ' : '') + (seconds % 60) + ' s';
}

// Only the next allowed time is shared across tabs. No addresses or credentials.
export function createRecoveryRequests(storage:()=>StoragePort, now:Clock=Date.now) {
  let deadline = 0;
  let pending = false;
  function remaining() {
    try {
      const t = Number(storage().getItem(recoveryStorageKey));
      if (Number.isFinite(t) && t > now() && t <= now() + 86400000) deadline = Math.max(deadline,t);
    } catch { /* Browsers may deny access to storage. Keep the in-memory timer. */ }
    return Math.max(0,Math.ceil((deadline-now())/1000));
  }
  function wait(seconds:number) {
    remaining();
    deadline=Math.max(deadline,now()+1000*seconds);
    try { storage().setItem(recoveryStorageKey,String(deadline)); } catch { /* memory only */ }
  }
  async function request(email:string, origin:string, send:Send):Promise<AuthResult> {
    if (pending || remaining()) return {ok:false,message:'Confira a caixa de entrada e o spam antes de solicitar outro link.'};
    const address=email.trim().toLowerCase();
    if (!address) return {ok:false,message:'Informe o e-mail da sua conta.'};
    pending=true;
    wait(60);
    try {
      const {error}=await send(address,{redirectTo:recoveryUrl(origin)});
      if (error) throw error;
      wait(60);
      return {ok:true,message:recoveryRequested};
    } catch (error) {
      const failure=recoveryError(error);
      wait(failure.seconds);
      return {ok:false,message:failure.message};
    } finally { pending=false; }
  }
  return {request,remaining};
}

export const recoveryRequests=createRecoveryRequests(()=>window.localStorage);

// Only Supabase's validated recovery event can start this state. A normal
// authenticated session, a query string or the page path cannot authorize it.
export function recoveryIdentity(current:string|null,event:string,uid?:string) {
  if (event==='PASSWORD_RECOVERY') return uid || null;
  if (!uid || uid!==current || event==='SIGNED_OUT' || event==='SIGNED_IN' || event==='USER_UPDATED') return null;
  return current;
}
