import { PropsWithChildren, useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../core/auth/AuthProvider';
import { PERMISSIONS } from '../../core/auth/permissions';
import { AppLink, useAppRouter } from '../../core/router/router';
import {
  getOrganizationSettings,
  applyOrganizationRegionalPreferences,
} from '../../features/settings/core/settings-service';
import { applyUserAppearance, getUserPreferences } from '../../features/settings/user-preferences-service';
import { NotificationCenter } from '../../features/notifications/NotificationCenter';
import { installRuntimeLocaleObserver } from '../../features/settings/runtime-preferences';
import './workspace.css';

import { readSidebarPreference, writeSidebarPreference, parseSidebarStorageEvent } from './sidebarState';

// AppSidebar e estado de navegação da Slim 6e500d0. Autenticação e permissões da Hárpia.
export function InternalShell({ children }: PropsWithChildren) {
  const auth = useAuth();
  const { pathname: currentPath, navigate } = useAppRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const navId = useId();
  const asideRef = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previousShell = document.body.dataset.harpiaShell;
    document.body.dataset.harpiaShell = '1';
    try {
      setCollapsed(readSidebarPreference(window.localStorage));
    } catch {
      /* no-op */
    }
    const sync = (event: StorageEvent) => {
      const next = parseSidebarStorageEvent(event.key, event.newValue);
      if (next !== null) setCollapsed(next);
    };
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storage', sync);
      if (previousShell === undefined) delete document.body.dataset.harpiaShell;
      else document.body.dataset.harpiaShell = previousShell;
    };
  }, []);
  useEffect(() => {
    setMobileOpen(false);
  }, [currentPath]);
  useEffect(() => {
    if (!mobileOpen) return;
    const media = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (media.matches) setMobileOpen(false);
    };
    media.addEventListener('change', closeOnDesktop);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () =>
      Array.from(
        asideRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex="0"]') ??
          [],
      ).filter((el) => el.getClientRects().length > 0);
    const frame = window.requestAnimationFrame(() => focusable()[0]?.focus());
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first || !asideRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !asideRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('keydown', key);
      document.body.style.overflow = previousOverflow;
      mobileTrigger.current?.focus();
    };
  }, [mobileOpen]);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      writeSidebarPreference(window.localStorage, next);
    } catch {
      /* no-op */
    }
  }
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
  const groups = [
    {
      label: 'Operação',
      items: [
        link('Painel', '', P.DASHBOARD_VIEW),
        link('Imóveis', 'catalogo', P.CATALOG_VIEW, P.CATALOG_MANAGE, P.CATALOG_PUBLISH),
        link('Agenda', 'calendario', P.CALENDAR_VIEW, P.CALENDAR_MANAGE),
      ],
    },
    {
      label: 'Comercial',
      items: [
        link('Funil de vendas', 'crm', P.CRM_VIEW, P.CRM_MANAGE),
        link('Públicos', 'publicos', P.CRM_VIEW, P.CRM_MANAGE),
        link('Inbox', 'inbox', P.INBOX_VIEW, P.INBOX_MANAGE),
        link('Automações', 'automatize', P.AUTOMATIONS_VIEW, P.AUTOMATIONS_MANAGE),
        link('SalesBot', 'salesbot', P.SALESBOT_VIEW, P.SALESBOT_MANAGE),
        link(
          'Execuções',
          'execucoes',
          P.SALESBOT_VIEW,
          P.SALESBOT_MANAGE,
          P.AUTOMATIONS_VIEW,
          P.AUTOMATIONS_MANAGE,
        ),
        link('Marketing', 'marketing'),
      ],
    },
    {
      label: 'Configurações',
      items: [
        link('Geral', 'configuracoes'),
        link('Integrações', 'integracoes', P.INTEGRATIONS_VIEW, P.INTEGRATIONS_MANAGE),
        link('Usuários', 'usuarios', P.USERS_VIEW, P.USERS_MANAGE),
        link('Permissões', 'permissoes', P.ROLES_VIEW, P.ROLES_MANAGE),
      ],
    },
  ];
  return (
    <div className="hp-workspace" data-compact={collapsed}>
      <button
        ref={mobileTrigger}
        type="button"
        className="hp-mobile"
        aria-expanded={mobileOpen}
        aria-controls={navId}
        onClick={() => setMobileOpen(true)}
      >
        ☰ Menu
      </button>
      {mobileOpen && <div className="hp-shade" onClick={() => setMobileOpen(false)} />}
      <aside
        id={navId}
        ref={asideRef}
        aria-label="Menu Hárpia"
        data-open={mobileOpen}
        role={mobileOpen ? 'dialog' : undefined}
        aria-modal={mobileOpen || undefined}
      >
        <div className="hp-brand">
          <img src="/assets/brand/harpia-original-white.png" alt="Hárpia" />
          <strong>Hárpia Patrimonial</strong>
          <button className="hp-mobile" onClick={() => setMobileOpen(false)} aria-label="Fechar menu">
            ×
          </button>
        </div>
        <button
          className="hp-resize"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          {collapsed ? '»' : '‹ Recolher menu'}
        </button>
        <nav aria-label="Módulos">
          {groups.map(({ label, items }, index) => {
            const links = items.filter((i) => i.allowed);
            if (!links.length) return null;
            const active = links.some((i) => i.href === currentPath);
            const open = openGroups[label] ?? (active || index === 0);
            const id = navId + '-' + index;
            return (
              <section key={label}>
                <button
                  aria-controls={id}
                  aria-expanded={open}
                  title={label}
                  onClick={() => {
                    const expand = collapsed && !mobileOpen;
                    if (expand) toggleCollapsed();
                    setOpenGroups((prev) => ({ ...prev, [label]: expand || !open }));
                  }}
                >
                  <span>{label}</span>
                  <b aria-hidden="true">{label[0]}</b>
                </button>
                <div id={id} hidden={!open}>
                  {links.map((item) => (
                    <AppLink
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      aria-current={currentPath === item.href ? 'page' : undefined}
                      onClick={() => setMobileOpen(false)}
                    >
                      {item.label}
                    </AppLink>
                  ))}
                </div>
              </section>
            );
          })}
        </nav>
        <footer>
          <span>{auth.profile?.full_name || auth.user?.email}</span>
          <button onClick={logout}>Sair</button>
        </footer>
      </aside>
      <main className="internal-main">{children}</main>
      <NotificationCenter />
    </div>
  );
}
