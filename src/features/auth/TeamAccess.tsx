import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useRecoveryWait} from './useRecoveryWait';
import {recoveryRequested,waitLabel} from '../../core/auth/recovery';
import {useAuth} from '../../core/auth/AuthProvider';
import {AppLink,useAppRouter} from '../../core/router/router';
import {loginDestination} from '../../core/auth/clientAccess';
import {internalPath} from '../../core/router/crm-routes';
import {Button} from '../../shared/crm/button';
import {Input} from '../../shared/crm/input';
import {AccessCard,AccessField,accessInputClass,accessLinkClass} from './AccessCard';
import {PasswordInput} from './PasswordInput';
import '../agenda/agenda.css';
import './access.css';

export function TeamAccess({recovery=false}:{recovery?:boolean}){
 const auth=useAuth();
 const {navigate,search}=useAppRouter();
 const params=new URLSearchParams(search);
 const mode=params.get('mode');
 const isRecovery=recovery||mode==='recovery'||auth.recoveryMode;
 const isForgot=!isRecovery&&mode==='forgot';
 const recoveryReady=auth.loading || (auth.isAuthenticated && auth.recoveryMode && !auth.profile) ? null : auth.isAuthenticated && auth.recoveryMode && !!auth.profile?.is_active;
 const invalidLink='Este link expirou ou já foi usado. Abra somente o e-mail mais recente.';
 const next=params.get('next')||'';
 const destination=loginDestination(auth.profile,next,internalPath);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [slowLogin,setSlowLogin]=useState(false);
 const [recoverySent,setRecoverySent]=useState(false);
 const busy=useRef(false);
 const wait=useRecoveryWait(isForgot,loading);
 const clearForm=()=>{setEmail('');setPassword('');setConfirmPassword('');setError('');setRecoverySent(false)};
 function returnToLogin(){clearForm();navigate('/auth',{replace:true})}
 useEffect(()=>{
  if(!loading)return;
  const timeout=window.setTimeout(()=>setSlowLogin(true),8000);
  return ()=>window.clearTimeout(timeout);
 },[loading]);
 useEffect(()=>{
  if(!auth.loading&&auth.isAuthenticated&&destination&&!isRecovery&&!isForgot&&!loading)navigate(destination,{replace:true});
 },[auth.loading,auth.isAuthenticated,isRecovery,isForgot,destination,navigate,loading]);
 useEffect(()=>{clearForm()},[mode]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy.current||auth.loading||wait>0)return;
  if(isRecovery&&(!recoveryReady||password!==confirmPassword)){setError(!recoveryReady?invalidLink:'As senhas não coincidem.');return}
  busy.current=true;setLoading(true);setSlowLogin(false);setError('');
  try{
   const result=isRecovery?await auth.updatePassword(password):isForgot?await auth.requestPasswordReset(email):await auth.signIn({email,password});
   if(!result.ok){setError(result.message||'Não foi possível concluir o acesso.');return}
   if(isForgot){setRecoverySent(true);return}
   if(isRecovery){clearForm();navigate(auth.isInternalUser?'/dashboard':'/cliente',{replace:true});}
  }catch{setError('Não foi possível concluir o acesso. Tente novamente.')}
  finally{busy.current=false;setLoading(false);setSlowLogin(false)}
 }
  const title = isRecovery ? "Redefinir senha" : isForgot ? "Recuperar senha" : undefined;

  return (
    <AccessCard title={title}>
      {isRecovery && recoveryReady !== true ? (
        <div className="mt-5 space-y-4 text-sm">
          {recoveryReady === null ? <p role="status">Validando o link…</p> : <>
            <p role="alert">{invalidLink}</p>
            <AppLink href="/auth?mode=forgot" className={accessLinkClass}>Solicitar novo link</AppLink>
          </>}
        </div>
      ) : recoverySent && isForgot ? (
        <div className="mt-5 space-y-4 text-sm">
          <p role="status">{recoveryRequested}</p>
          <button type="button" className={accessLinkClass} onClick={returnToLogin}>Voltar ao login</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">

          {!isRecovery && <AccessField label="E-mail" id="access-email">
            <Input id="access-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className={accessInputClass} />
          </AccessField>}
          {!isForgot && <AccessField label={isRecovery ? "Nova senha" : "Senha"} id="access-password">
            <PasswordInput id="access-password" autoComplete={isRecovery ? "new-password" : "current-password"} required minLength={isRecovery ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} className={accessInputClass} />
          </AccessField>}
          {isRecovery && <AccessField label="Confirmar nova senha" id="access-password-confirmation">
            <PasswordInput id="access-password-confirmation" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className={accessInputClass} />
          </AccessField>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {isForgot && wait>0 && !error && <p className="text-sm" role="status">Confira seu último e-mail e o spam. Aguarde antes de solicitar outro link.</p>}
          {slowLogin && !error && <p role="status" className="text-sm text-muted-foreground">O acesso está demorando. Aguarde a resposta.</p>}
          <Button type="submit" disabled={loading||auth.loading||wait>0} className="h-10 w-full">
            {loading ? "Aguarde…" : wait>0 ? waitLabel(wait) : isRecovery ? "Salvar nova senha" : isForgot ? "Enviar link" : "Entrar"}
          </Button>
          {!isRecovery&&!isForgot&&<div className="flex justify-between gap-3 text-xs"><AppLink className={accessLinkClass} href="/auth?mode=forgot">Esqueci minha senha</AppLink><a className={accessLinkClass} href="https://harpiapatrimonial.com/">Voltar ao site</a></div>}
          {!isRecovery&&!isForgot&&!auth.isAuthenticated&&<div className="flex flex-wrap justify-between gap-3 text-xs">
            <AppLink className={accessLinkClass} href="/entrar">Área do cliente</AppLink>
            <AppLink className={accessLinkClass} href="/cadastro">Criar conta de cliente</AppLink>
          </div>}
          {isForgot && <button type="button" onClick={returnToLogin} className={accessLinkClass}>Voltar ao login</button>}
        </form>
      )}
    </AccessCard>
  );
}
