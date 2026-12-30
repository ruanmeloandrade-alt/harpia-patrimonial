import { PropsWithChildren, useEffect, useState } from 'react';
import { useAuth } from '../../core/auth/AuthProvider';
import { signupClientId, synchronizeSignup } from '../../core/auth/clientSignup';
import { requireSupabase } from '../../core/supabase/client';
import { FullPageState } from '../../shared/components/FullPageState';

export function ClientSignupSync({children}: PropsWithChildren) {
  const {session, profile, recoveryMode, loading} = useAuth();
  const clientId = loading || recoveryMode ? null : signupClientId(session, profile);
  if (!clientId) return <>{children}</>;
  return <SyncOnce key={clientId} clientId={clientId}>{children}</SyncOnce>;
}

// This also runs on a fresh browser after confirmation and on public return URLs.
// A completed receipt is stored on the server, never in browser storage.
function SyncOnce({clientId, children}: PropsWithChildren<{clientId:string}>) {
  const [state,setState] = useState<'pending'|'failed'|'done'>('pending');
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function sync() {
      try {
        const client = requireSupabase();
        const {data,error} = await client.auth.getSession();
        if (!active) return;
        if (error) throw error;
        const linked = await synchronizeSignup(clientId, data.session, headers =>
          client.functions.invoke('client-area-data', {headers,body:{}}));
        if (active) setState(linked ? 'done' : 'failed');
      } catch {
        if (active) setState('failed');
      }
    }
    const timer = window.setTimeout(() => {
      if (active) { active=false; setState('failed'); }
    }, 15000);
    void sync().finally(() => window.clearTimeout(timer));
    return () => { active=false; window.clearTimeout(timer); };
  }, [clientId, attempt]);

  if (state === 'pending') return <FullPageState title="Sincronizando seu atendimento" />;
  if (state === 'failed') return (
    <main className="state-page">
      <section className="state-card">
        <h1>Seu cadastro foi concluído</h1>
        <p role="alert" className="muted state-copy">Ainda não conseguimos confirmar o vínculo com seu atendimento. Tente novamente sem criar outra conta.</p>
        <button type="button" className="button button-primary" onClick={() => {
          setState('pending');
          setAttempt(value => value + 1);
        }}>Tentar sincronizar novamente</button>
        <button type="button" className="button" onClick={() => setState('done')}>Continuar para minha conta</button>
      </section>
    </main>
  );
  return <>{children}</>;
}
