import {Bot, Workflow, History} from 'lucide-react';
import {useAuth} from '../../core/auth/AuthProvider';
import {PERMISSIONS as P} from '../../core/auth/permissions';
import {AppLink} from '../../core/router/router';

export function AutomationLinks() {
  const {hasPermission}=useAuth();
  const bots=[P.SALESBOT_VIEW,P.SALESBOT_MANAGE].some(hasPermission);
  const triggers=[P.AUTOMATIONS_VIEW,P.AUTOMATIONS_MANAGE].some(hasPermission);
  if(!bots&&!triggers)return null;
  return <nav aria-label="Automações" className="hp-mode">
    {bots && <AppLink href="/interno/salesbot"><Bot size={16}/> Salesbot</AppLink>}
    {triggers && <AppLink href="/interno/automatize"><Workflow size={16}/> Gatilhos</AppLink>}
    <AppLink href="/interno/execucoes"><History size={16}/> Execuções</AppLink>
  </nav>;
}
