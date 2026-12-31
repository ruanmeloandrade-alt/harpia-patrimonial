import {registrationOptions, registrationResult} from './clientSignup';
import {activeAccess} from './clientAccess';
import { createContext, useRef, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { recoveryRequests } from './recovery';
import { isSupabaseConfigured, supabase, hasRecoveryFor, finishRecovery } from '../supabase/client';
import type { AuthContextValue, AuthResult, SignInInput, SignUpClientInput, UserProfile } from './types';

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeError(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Não foi possível concluir a operação.';
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [permissions, setPermissions] = useState<ReadonlySet<string>>(new Set());

  const currentLoad=useRef(0);
  const loadIdentity = useCallback(async (nextUser: User | null) => {
    const ticket=++currentLoad.current;
    if (!supabase || !nextUser) {
      setProfile(null);
      setPermissions(new Set());
      return;
    }

    const [{ data: profileData, error: profileError }, { data: permissionData, error: permissionError }] = await Promise.all([
      supabase.from('user_profiles').select('id,full_name,whatsapp,account_type,is_active,created_at,updated_at').eq('id', nextUser.id).maybeSingle(),
      supabase.from('current_user_permissions').select('permission_key'),
    ]);

    if(ticket!==currentLoad.current)return;
    if (profileError) throw profileError;
    if (permissionError) throw permissionError;

    setProfile((profileData as UserProfile | null) ?? null);
    setPermissions(new Set((permissionData ?? []).flatMap((item) => item.permission_key ? [item.permission_key] : [])));
  }, []);

  const adoptSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    setUser(nextSession?.user ?? null);
    await loadIdentity(nextSession?.user ?? null);
  }, [loadIdentity]);

  const refreshProfile = useCallback(async () => {
    await loadIdentity(user);
  }, [loadIdentity, user]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    async function bootstrap() {
      try {
        const { data, error } = await supabase!.auth.getSession();
        if (error) throw error;
        if (!active) return;
        await adoptSession(data.session);
        if (active) setRecoveryMode(hasRecoveryFor(data.session?.user.id));
      } catch (error) {
        console.error('[auth] bootstrap failed', error);
        if (active) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setPermissions(new Set());
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();

    const { data: listener } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, nextSession) => {
      setRecoveryMode(event === 'PASSWORD_RECOVERY' || hasRecoveryFor(nextSession?.user.id));
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      queueMicrotask(() => {
        loadIdentity(nextSession?.user ?? null).catch((error) => console.error('[auth] identity refresh failed', error));
      });
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [adoptSession, loadIdentity]);

  const signUpClient = useCallback(async (input: SignUpClientInput): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Backend ainda não conectado.' };
    try {
      const before = await supabase.auth.getSession();
      if (before.error) throw before.error;
      if (before.data.session) {
        return {ok:false,message:'Já existe uma conta conectada neste navegador. Use um perfil separado para outro cadastro.'};
      }
      const { data, error } = await supabase.auth.signUp(registrationOptions(input, window.location.origin));
      if (error) throw error;
      const result = registrationResult(data.user, data.session);
      if (result.ok && data.session) await adoptSession(data.session);
      return result;
    } catch (error) {
      return { ok: false, message: normalizeError(error) };
    }
  }, [adoptSession]);

  const signIn = useCallback(async (input: SignInInput): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Backend ainda não conectado.' };
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: input.email.trim().toLowerCase(),
        password: input.password,
      });
      if (error) throw error;
      await adoptSession(data.session);
      return { ok: true };
    } catch (error) {
      return { ok: false, message: normalizeError(error) };
    }
  }, [adoptSession]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({scope:'local'});
    if (error) throw error;
    setRecoveryMode(false);
    await adoptSession(null);
  }, [adoptSession]);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Backend ainda não conectado.' };
    const client=supabase;
    return recoveryRequests.request(email, window.location.origin, (address, options) =>
      client.auth.resetPasswordForEmail(address,options));
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Backend ainda não conectado.' };
    if (password.length < 8) return { ok: false, message: 'A nova senha precisa ter pelo menos 8 caracteres.' };
    try {
      if (!recoveryMode || !hasRecoveryFor(user?.id)) return {ok:false,message:'Abra o link mais recente de recuperação.'};
      const {data, error: identityError} = await supabase.auth.getUser();
      if (identityError || !data.user || data.user.id!==user?.id || !hasRecoveryFor(data.user.id)) {
        return {ok:false,message:'A sessão de recuperação expirou. Solicite outro link.'};
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        const message=error.code==='same_password'?'Use uma senha diferente da anterior.':
          error.code==='weak_password'?'Escolha uma senha mais forte.':'Não foi possível salvar a nova senha. Confira a conexão e a validade do link.';
        return {ok:false,message};
      }
      finishRecovery();
      setRecoveryMode(false);
      return { ok: true, message: 'Senha atualizada com sucesso.' };
    } catch (error) {
      return { ok: false, message: normalizeError(error) };
    }
  }, [recoveryMode,user?.id]);

  const value = useMemo<AuthContextValue>(() => ({
    configurationReady: isSupabaseConfigured,
    loading,
    recoveryMode,
    session,
    user,
    isAuthenticated: Boolean(user),
    ...activeAccess(user?.id,profile,permissions),
    signUpClient,
    signIn,
    signOut,
    requestPasswordReset,
    updatePassword,
    refreshProfile,
  }), [loading, permissions, profile, recoveryMode, refreshProfile, requestPasswordReset, session, signIn, signOut, signUpClient, updatePassword, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
