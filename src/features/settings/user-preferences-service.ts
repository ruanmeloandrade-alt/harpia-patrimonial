import { requireSupabase } from '../../core/supabase/client';

export type UserThemePreference = 'light' | 'dark' | 'system';

export type UserPreferences = {
  theme: UserThemePreference;
  compact_mode: boolean;
  popup_notifications: boolean;
  sound_notifications: boolean;
  browser_notifications: boolean;
  notify_new_lead: boolean;
  notify_new_message: boolean;
  notify_task_due: boolean;
  notify_automation_failure: boolean;
  notify_integration_failure: boolean;
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'system',
  compact_mode: false,
  popup_notifications: true,
  sound_notifications: true,
  browser_notifications: false,
  notify_new_lead: true,
  notify_new_message: true,
  notify_task_due: true,
  notify_automation_failure: true,
  notify_integration_failure: true,
};

export function applyUserAppearance(preferences: Pick<UserPreferences, 'theme' | 'compact_mode'>) {
  if (typeof document === 'undefined') return;
  const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolvedTheme = preferences.theme === 'system' ? (prefersDark ? 'dark' : 'light') : preferences.theme;
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme;
  root.dataset.themePreference = preferences.theme;
  root.dataset.compact = preferences.compact_mode ? 'true' : 'false';
}

const preferenceFields = 'theme,compact_mode,popup_notifications,sound_notifications,browser_notifications,notify_new_lead,notify_new_message,notify_task_due,notify_automation_failure,notify_integration_failure';

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const supabase = requireSupabase() as any;
  const { data, error } = await supabase
    .from('user_preferences')
    .select(preferenceFields)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;

  // Vários componentes abrem juntos no primeiro acesso. A leitura nunca deve criar linhas concorrentes.
  if (!data) return { ...DEFAULT_USER_PREFERENCES };
  return { ...DEFAULT_USER_PREFERENCES, ...(data as Partial<UserPreferences>) };
}

export async function updateUserPreferences(userId: string, patch: Partial<UserPreferences>): Promise<UserPreferences> {
  const supabase = requireSupabase() as any;
  const changed = Object.fromEntries(Object.entries(patch)
    .filter(([field, value]) => Object.hasOwn(DEFAULT_USER_PREFERENCES, field) && value !== undefined));
  const { data, error } = await supabase
    .from('user_preferences')
    .upsert({ user_id: userId, ...changed, updated_at: new Date().toISOString() },
      { onConflict: 'user_id', defaultToNull: false })
    .select(preferenceFields)
    .single();
  if (error || !data) throw error || new Error('Não foi possível confirmar as preferências.');
  const next: UserPreferences = { ...DEFAULT_USER_PREFERENCES, ...data };
  applyUserAppearance(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('harpia:user-preferences-updated', { detail: { ...next, user_id: userId } }));
  }
  return next;
}
