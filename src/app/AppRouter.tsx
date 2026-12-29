import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Condominiums } from '../features/condominiums/Condominiums';
import { ClientRoute, InternalRoute } from '../core/auth/guards';
import { PERMISSIONS } from '../core/auth/permissions';
import { Navigate, useAppRouter } from '../core/router/router';
import { TeamAccess } from '../features/auth/TeamAccess';
import { LoginPage } from '../features/auth/LoginPage';
import { RecoverPasswordPage } from '../features/auth/RecoverPasswordPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { matchesFront02PublicRoute } from '../features/public-site';
import { FullPageState } from '../shared/components/FullPageState';
import { InternalShell } from '../shared/components/InternalShell';
import { TutorialsPage } from '../features/tutorials/TutorialsPage';
import { IntegratedPublicExperience } from './IntegratedPublicExperience';
import { ingestPublicLead } from './integrations/publicLeadIngest';
import {
  IntegratedAutomations,
  IntegratedCalendar,
  IntegratedCatalog,
  IntegratedCrm,
  IntegratedDashboard,
  IntegratedExecutionLogs,
  IntegratedInbox,
  IntegratedMarketing,
  IntegratedClients,
  IntegratedAudience,
  IntegratedSalesBot,
  IntegratedSettings,
} from './IntegratedInternalModules';

function TutorialsView() {
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:1}}}));
  return <QueryClientProvider client={client}><TutorialsPage /></QueryClientProvider>;
}

function CondoView() {
  const [client] = useState(() => new QueryClient({defaultOptions:{queries:{retry:1}}}));
  return <QueryClientProvider client={client}><Condominiums /></QueryClientProvider>;
}

export function AppRouter() {
  const { pathname: rawPathname } = useAppRouter();
  const pathname = rawPathname !== '/' ? rawPathname.replace(/\/+$/, '') : '/';

  if (pathname === '/entrar') return <LoginPage />;
  if (pathname === '/cadastro') {
    return (
      <RegisterPage
        onClientRegistered={async ({ fullName, email, whatsapp }) => {
          await ingestPublicLead({
            contact: { name: fullName, email, whatsapp },
            origin: 'site',
            action: 'account_created',
            page: '/cadastro',
            occurredAt: new Date().toISOString(),
            metadata: { source: 'client-signup' },
          });
        }}
      />
    );
  }
  if (pathname === '/recuperar-senha') return <RecoverPasswordPage />;
  if (pathname === '/nova-senha') return <TeamAccess recovery />;
  if (pathname === '/conta') {
    return (
      <ClientRoute>
        <Navigate to="/cliente" />
      </ClientRoute>
    );
  }
  if (pathname === '/sistema') return <Navigate to="/interno" />;
  if (pathname === '/interno/entrar') return <TeamAccess />;
  if(pathname==='/cliente')return <ClientRoute><IntegratedPublicExperience /></ClientRoute>;
  if (matchesFront02PublicRoute(pathname)) return <IntegratedPublicExperience />;

  if (pathname.startsWith('/interno')) {
    let page = <IntegratedDashboard />;
    let permission: string | undefined = PERMISSIONS.DASHBOARD_VIEW;
    let permissions: string[] | undefined;

    if (pathname === '/interno/condominios') {
      page = <CondoView />;
      permission = undefined;
      permissions = [PERMISSIONS.CONDO_VIEW, PERMISSIONS.CONDO_MANAGE];
    } else if (pathname === '/interno/catalogo') {
      page = <IntegratedCatalog />;
      permission = undefined;
      permissions = [PERMISSIONS.CATALOG_VIEW, PERMISSIONS.CATALOG_MANAGE, PERMISSIONS.CATALOG_PUBLISH];
    } else if (pathname === '/interno/clientes') {
      page = <IntegratedClients />;
      permission = undefined;
      permissions = [PERMISSIONS.CRM_VIEW, PERMISSIONS.CRM_MANAGE];
    } else if (pathname === '/interno/tutoriais') {
      page = <TutorialsView />;
      permission = undefined;
    } else if (pathname === '/interno/publicos') {
      page = <IntegratedAudience />;
      permission = undefined;
      permissions = [PERMISSIONS.CRM_VIEW, PERMISSIONS.CRM_MANAGE];
    } else if (pathname === '/interno/crm') {
      page = <IntegratedCrm />;
      permission = undefined;
      permissions = [PERMISSIONS.CRM_VIEW, PERMISSIONS.CRM_MANAGE];
    } else if (pathname === '/interno/calendario') {
      page = <IntegratedCalendar />;
      permission = undefined;
      permissions = [PERMISSIONS.CALENDAR_VIEW, PERMISSIONS.CALENDAR_MANAGE];
    } else if (pathname === '/interno/inbox') {
      page = <IntegratedInbox />;
      permission = undefined;
      permissions = [PERMISSIONS.INBOX_VIEW, PERMISSIONS.INBOX_MANAGE];
    } else if (pathname === '/interno/salesbot') {
      page = <IntegratedSalesBot />;
      permission = undefined;
      permissions = [PERMISSIONS.SALESBOT_VIEW, PERMISSIONS.SALESBOT_MANAGE];
    } else if (pathname === '/interno/automatize') {
      page = <IntegratedAutomations />;
      permission = undefined;
      permissions = [PERMISSIONS.AUTOMATIONS_VIEW, PERMISSIONS.AUTOMATIONS_MANAGE];
    } else if (pathname === '/interno/agentes-ia') {
      return <Navigate to="/interno" />;
    } else if (pathname === '/interno/execucoes') {
      page = <IntegratedExecutionLogs />;
      permission = undefined;
      permissions = [
        PERMISSIONS.SALESBOT_VIEW,
        PERMISSIONS.SALESBOT_MANAGE,
        PERMISSIONS.AUTOMATIONS_VIEW,
        PERMISSIONS.AUTOMATIONS_MANAGE,
      ];
    } else if (pathname === '/interno/marketing') {
      page = <IntegratedMarketing />;
      permission = undefined;
      permissions = undefined;
    } else if (pathname === '/interno/integracoes') {
      page = <IntegratedSettings initialTab="integrations" />;
      permission = undefined;
      permissions = [PERMISSIONS.INTEGRATIONS_VIEW, PERMISSIONS.INTEGRATIONS_MANAGE];
    } else if (pathname === '/interno/usuarios' || pathname === '/interno/permissoes') {
      page = <IntegratedSettings initialTab="users" />;
      permission = undefined;
      permissions = [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_MANAGE, PERMISSIONS.ROLES_VIEW, PERMISSIONS.ROLES_MANAGE];
    } else if (pathname === '/interno/configuracoes') {
      page = <IntegratedSettings />;
      permission = undefined;
      permissions = undefined;
    } else if (pathname !== '/interno') {
      return <FullPageState title="Página não encontrada" actionHref="/interno" actionLabel="Voltar ao painel" />;
    }

    return (
      <InternalRoute permission={permission} permissions={permissions}>
        <InternalShell>{page}</InternalShell>
      </InternalRoute>
    );
  }

  return <FullPageState title="Página não encontrada" description="O endereço acessado não existe nesta versão da plataforma." actionHref="/" actionLabel="Voltar ao início" />;
}
