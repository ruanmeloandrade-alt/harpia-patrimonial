import { FormEvent, useState } from 'react';
import {useRecoveryWait} from './useRecoveryWait';
import {waitLabel} from '../../core/auth/recovery';
import { useAuth } from '../../core/auth/AuthProvider';
import { AuthCard } from './AuthCard';

export function RecoverPasswordPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const wait=useRecoveryWait(true,busy);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || wait>0) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const result = await auth.requestPasswordReset(email);
    setBusy(false);
    if (!result.ok) setError(result.message || 'Não foi possível iniciar a recuperação.');
    else setMessage(result.message || 'Confira seu e-mail.');
  }

  return (
    <AuthCard eyebrow="RECUPERAR ACESSO" title="Redefina sua senha" description="Informe o e-mail da sua conta para receber o link de recuperação." onSubmit={submit} submitLabel={wait>0 ? waitLabel(wait) : 'Enviar link'} disabled={wait>0} busy={busy} error={!auth.configurationReady ? 'O backend dedicado da Hárpia ainda não foi conectado.' : error} message={message || (wait>0 && !error && !busy ? 'Confira o último e-mail e a pasta de spam antes de solicitar outro link.' : null)} footerText="Lembrou a senha?" footerHref="/entrar" footerLabel="Voltar ao login">
      <label className="field"><span>E-mail</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
    </AuthCard>
  );
}
