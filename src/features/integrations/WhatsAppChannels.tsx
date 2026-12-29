import { useState } from 'react';
import { Button } from '../../shared/crm/button';
import { WhatsAppConnectPanel } from './WhatsAppConnectPanel';
import { listWhatsAppChannelAccounts, type WhatsAppChannelAccount } from './whatsappAccounts';
import { listWhatsAppSessions, type WhatsAppSession } from './whatsappControl';

export function channelStatus(account: WhatsAppChannelAccount, sessions: WhatsAppSession[], now: number) {
  if (!account.sessionId) return 'Sem vínculo';
  const matching = sessions.filter((s) => s.sessionId === account.sessionId);
  if (matching.length !== 1) return matching.length ? 'Sessão ambígua' : 'Sessão ausente';
  const session = matching[0];
  if ([account.status, session.status].includes('reauth_required') || session.qrAvailable)
    return 'Pareamento necessário';
  if ([account.status, session.status].includes('degraded')) return 'Conexão degradada';
  if (account.status !== 'connected' || session.status !== 'connected') return 'Conexão não confirmada';
  const age = now - Date.parse(account.lastHeartbeatAt ?? '');
  return age >= 0 && age <= 120000 ? 'Conexão confirmada' : 'Sinal desatualizado';
}

export function WhatsAppChannels() {
  const [open,setOpen]=useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    at: number;
    rows: { id: string; name: string; status: string }[];
  }>();
  const [error, setError] = useState(false);
  async function check() {
    setBusy(true);
    setResult(undefined);
    setError(false);
    try {
      const [accounts, sessions] = await Promise.all([listWhatsAppChannelAccounts(), listWhatsAppSessions()]);
      const at = Date.now();
      setResult({
        at,
        rows: accounts.map((a, i) => ({
          id: a.id,
          name: a.displayName || 'Canal ' + (i + 1),
          status:
            accounts.filter((b) => b.sessionId === a.sessionId).length > 1 && a.sessionId
              ? 'Vínculo ambíguo'
              : channelStatus(a, sessions, at),
        })),
      });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="f05-card">
      <div className="hp-agenda"><div className="flex flex-wrap items-center justify-between gap-3 mb-3">
       <h3 className="font-medium">WhatsApp</h3>
       <Button type="button" onClick={()=>setOpen(true)}>Conectar por QR Code</Button>
      </div></div>
      {open&&<WhatsAppConnectPanel onClose={()=>{setOpen(false);setResult(undefined)}}/>}
      <button type="button" className="button button-primary" disabled={busy} onClick={check}>
        {busy ? 'Consultando…' : 'Verificar sessões'}
      </button>
      {error && (
        <p role="alert">
          Não foi possível verificar as sessões. Confira o acesso e a disponibilidade do conector.
        </p>
      )}
      {result && (
        <div role="status">
          <p>Consulta em {new Date(result.at).toLocaleString('pt-BR')}</p>
          {result.rows.length ? (
            <ul>
              {result.rows.map((r) => (
                <li key={r.id}>
                  {r.name} — {r.status}
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhum canal disponível.</p>
          )}
        </div>
      )}
    </article>
  );
}
