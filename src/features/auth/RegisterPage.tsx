import { FormEvent, useMemo, useState } from 'react';
import { useAuth } from '../../core/auth/AuthProvider';
import { useAppRouter } from '../../core/router/router';
import {internalPath} from '../../core/router/crm-routes';
import {clientDestination,clientContact} from '../../core/auth/clientAccess';
import { FullPageState } from '../../shared/components/FullPageState';
import { AuthCard } from './AuthCard';

export function RegisterPage() {
  const auth = useAuth();
  const { navigate, search } = useAppRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const returnTo = useMemo(() => clientDestination(search,internalPath), [search]);
  const loginHref = useMemo(
    () => returnTo === '/cliente' ? '/entrar' : `/entrar?retorno=${encodeURIComponent(returnTo)}`,
    [returnTo],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || auth.loading || auth.isAuthenticated || message) return;
    setError(null);
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.');
    let normalizedRegistration:ReturnType<typeof clientContact>;
    try{normalizedRegistration=clientContact(fullName,email,whatsapp)}catch(e){return setError(e instanceof Error?e.message:'Confira os campos.')}
    setBusy(true);
    const result = await auth.signUpClient({ ...normalizedRegistration, password });

    if (!result.ok) {
      setBusy(false);
      return setError(result.message || 'Não foi possível criar sua conta.');
    }

    setPassword('');
    setBusy(false);
    if (result.needsEmailConfirmation) {
      setMessage(result.message || 'Confirme seu e-mail antes de entrar.');
      return;
    }
    navigate(returnTo, { replace: true });
  }

  if (auth.loading) return <FullPageState title="Verificando sua sessão" />;
  if (auth.isAuthenticated && !busy) return <FullPageState
    title="Você já está conectado"
    description="Para cadastrar outra pessoa e manter esta sessão, use um perfil separado do navegador."
    actionHref={auth.isInternalUser ? '/interno' : '/cliente'} actionLabel="Voltar à minha conta" />;
  if (message) return <FullPageState title="Confira seu e-mail" description={message}
    actionHref={loginHref} actionLabel="Entrar depois da confirmação" />;

  return (
    <AuthCard
      eyebrow="CADASTRO RÁPIDO"
      title="Crie sua conta"
      description="Leva menos de um minuto. Usaremos seus dados para salvar seus interesses e agilizar o atendimento."
      onSubmit={submit}
      submitLabel="Criar minha conta"
      busy={busy}
      error={!auth.configurationReady ? 'O backend dedicado da Hárpia ainda não foi conectado.' : error}
      footerText="Já possui conta?"
      footerHref={loginHref}
      footerLabel="Entrar"
    >
      <label className="field"><span>Nome completo</span><input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label>
      <label className="field"><span>E-mail</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label className="field"><span>WhatsApp</span><input type="tel" autoComplete="tel" placeholder="(21) 99999-9999" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} required /></label>
      <label className="field"><span>Senha</span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /></label>
    </AuthCard>
  );
}
