import { ActivityNoticePopup } from "../../features/settings/CalendarNoticePopup";
import { PropsWithChildren, useEffect, useState } from 'react';
import { useAuth } from '../../core/auth/AuthProvider';
import { PERMISSIONS } from '../../core/auth/permissions';
import { AppLink, useAppRouter } from '../../core/router/router';
import {
  getOrganizationSettings,
  applyOrganizationRegionalPreferences,
} from '../../features/settings/core/settings-service';
import { applyUserAppearance, getUserPreferences } from '../../features/settings/user-preferences-service';
import { CalendarNoticePopup } from '../../features/agenda/CalendarNoticePopup';
import { NotificationCenter } from '../../features/notifications/NotificationCenter';
import { installRuntimeLocaleObserver } from '../../features/settings/runtime-preferences';
import './workspace.css';

import { Bot, ChevronDown, Columns3, Menu, CalendarDays, Building2, House, LogOut, History, Workflow, Settings2, MessageCircle, Target } from "lucide-react";
export function InternalShell({ children }: PropsWithChildren) {
  const auth = useAuth();
  const {pathname, navigate} = useAppRouter();
  const path = pathname.replace(/\/+$/, "");
  useEffect(() => {document.body.dataset.harpiaShell="1";return () => { delete document.body.dataset.harpiaShell; };},[]);
  useEffect(() => installRuntimeLocaleObserver(), []);

  useEffect(() => {
    let mounted = true;
    let media: MediaQueryList | null = null;
    let handleChange: (() => void) | null = null;

    void getOrganizationSettings()
      .then((settings) => {
        if (mounted) applyOrganizationRegionalPreferences(settings.preferences);
      })
      .catch(() => undefined);

    const userId = auth.user?.id;
    if (userId) {
      void getUserPreferences(userId)
        .then((preferences) => {
          if (!mounted) return;
          applyUserAppearance(preferences);
          if (preferences.theme === 'system' && typeof window !== 'undefined') {
            media = window.matchMedia('(prefers-color-scheme: dark)');
            handleChange = () => applyUserAppearance(preferences);
            media.addEventListener('change', handleChange);
          }
        })
        .catch(() => undefined);
    }

    return () => {
      mounted = false;
      if (media && handleChange) media.removeEventListener('change', handleChange);
    };
  }, [auth.user?.id]);

  async function logout() {
    await auth.signOut();
    navigate('/interno/entrar', { replace: true });
  }

  const P = PERMISSIONS;
  function link(label: string, slug: string, ...permissions: string[]) {
    return {
      label,
      href: slug ? '/interno/' + slug : '/interno',
      allowed: !permissions.length || permissions.some(auth.hasPermission),
    };
  }
  const modules = [
    {...link("Calendário","calendario",P.CALENDAR_VIEW,P.CALENDAR_MANAGE), to:"/interno/calendario", icon:CalendarDays},
    {...link("Pipeline","crm",P.CRM_VIEW,P.CRM_MANAGE), to:"/interno/crm", icon:Columns3},
    {...link("Conversas","inbox",P.INBOX_VIEW,P.INBOX_MANAGE), to:"/interno/inbox", icon:MessageCircle},
    {...link("Imóveis","catalogo",P.CATALOG_VIEW,P.CATALOG_MANAGE,P.CATALOG_PUBLISH), to:"/interno/catalogo", icon:House},
    {...link("Condomínios","condominios",P.CONDO_VIEW,P.CONDO_MANAGE), to:"/interno/condominios", icon:Building2},
    auth.hasPermission(P.SALESBOT_VIEW)||auth.hasPermission(P.SALESBOT_MANAGE)
      ? {...link("Automações","salesbot",P.SALESBOT_VIEW,P.SALESBOT_MANAGE), to:"/interno/salesbot", icon:Bot}
      : {...link("Automações","automatize",P.AUTOMATIONS_VIEW,P.AUTOMATIONS_MANAGE), to:"/interno/automatize", icon:Workflow},
    {...link("Públicos","publicos",P.CRM_VIEW,P.CRM_MANAGE), to:"/interno/publicos", icon:Target},
    {...link("Configurar","configuracoes"), to:"/interno/configuracoes", icon:Settings2},
  ];
  const collapsible = true;
  return <div className="hp-console"><div className="internal-main">
    {["/interno/automatize","/interno/salesbot","/interno/execucoes"].includes(path) && <nav aria-label="Automações" className="hp-mode">{modules[5].allowed && <AppLink href="/interno/salesbot"><Bot size={16}/> Salesbot</AppLink>}{[P.AUTOMATIONS_VIEW,P.AUTOMATIONS_MANAGE].some(auth.hasPermission) && <AppLink href="/interno/automatize"><Workflow size={16}/> Gatilhos</AppLink>}<AppLink href="/interno/execucoes"><History size={16}/> Execuções</AppLink></nav>}
    {["/interno/configuracoes","/interno/usuarios","/interno/integracoes","/interno/permissoes"].includes(path) && <nav className="hp-mode" aria-label="Conta"><AppLink href="/interno/configuracoes">Configurações</AppLink><button type="button" onClick={logout}><LogOut size={16}/> Sair</button></nav>}
    <ActivityNoticePopup key={auth.user?.id}/>{children}</div>
    <Dock key={path} path={path} modules={modules} collapsible={collapsible} />
    {auth.user && (auth.hasPermission(P.CALENDAR_VIEW) || auth.hasPermission(P.CALENDAR_MANAGE)) && <CalendarNoticePopup key={auth.user.id} userId={auth.user.id}/>}
    <NotificationCenter />
  </div>;
}
function Dock({path,collapsible,modules}:{path:string;collapsible:boolean;modules:{label:string;to:string;icon:typeof Bot;allowed:boolean}[]}) {
  const [expanded, setExpanded] = useState(!collapsible);
  const label = expanded ? "Recolher menu inferior" : "Mostrar menu inferior";
  const positions = [1, 2, 3, 4, 6, 7, 8, 9];
  return (
    <>

    {collapsible && (
      <button type="button" className="hp-dock-toggle" aria-label={label} title={label}
        aria-expanded={expanded} aria-controls="hp-main-dock" onClick={() => setExpanded(open => !open)}>
        {expanded ? <ChevronDown size={20} /> : <Menu size={20} />}
      </button>
    )}
    <nav id="hp-main-dock" hidden={!expanded} className="hp-dock" aria-label="Navegação principal">
      <div className="hp-dock-items">
        {modules.map(({ label, to, icon: Icon, allowed }, index) => allowed && (
          <AppLink key={to} href={to} style={{ gridColumn: positions[index] }} title={label} aria-label={label}
            aria-current={path === to || (to === "/interno/salesbot" && ["/interno/automatize", "/interno/execucoes"].includes(path)) || (to === "/interno/configuracoes" && ["/interno/usuarios","/interno/integracoes","/interno/permissoes"].includes(path)) ? "page" : undefined}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </AppLink>
        ))}
        <AppLink href="/interno" className="hp-dock-brand" aria-label="Hárpia Patrimonial, Dashboard" title="Dashboard" aria-current={path === "/interno" ? "page" : undefined}>
          <img src="/assets/brand/harpia-original-white.png" alt="" />
        </AppLink>
      </div>
    </nav>
    </>
  );
}