// Adaptado de crm.funis-de-venda.legacy / ListBoard da Slim 6e500d0.
import { useState, useEffect } from 'react';
import type { Lead, PipelineStage } from './domain';
import './list-board.css';

type View = 'kanban' | 'list';
export function useFunnelView() {
  const [view, setView] = useState<View>(() => {
    try {
      return localStorage.getItem('harpia.crmView') === 'list' ? 'list' : 'kanban';
    } catch {
      return 'kanban';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('harpia.crmView', view);
    } catch {
      /* armazenamento indisponível */
    }
  }, [view]);
  return [view, setView] as const;
}
const normalize = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function matchesContact(lead: Lead, query: string) {
  const term = normalize(query.trim());
  const phone = term.replace(/[\s()+.-]/g, '');
  return (
    !term ||
    normalize([lead.name, lead.email, lead.whatsapp, lead.interest?.label].join(' ')).includes(term) ||
    Boolean(phone && lead.whatsapp?.replace(/\D/g, '').includes(phone))
  );
}
type Props = {
  leads: Lead[];
  stages: PipelineStage[];
  assignees: { id: string; name: string }[];
  onLeadClick: (lead: Lead) => void;
  onMove?: (lead: Lead, stage: string) => void;
};
export function ListBoard({ leads, stages, assignees, onLeadClick, onMove }: Props) {
  const stageIds = new Set(stages.map((s) => s.id));
  const rows = stages
    .flatMap((stage) => leads.filter((lead) => lead.stageId === stage.id))
    .concat(leads.filter((lead) => !lead.stageId || !stageIds.has(lead.stageId)));
  return (
    <div className="hp-lead-table" tabIndex={0} role="region" aria-label="Contatos do funil">
      <table>
        <thead>
          <tr>
            {['Contato', 'Etapa', 'Interesse', 'Responsável', 'Origem', 'Última interação'].map((label) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((lead) => {
            const known = lead.stageId && stageIds.has(lead.stageId);
            return (
              <tr key={lead.id}>
                <td>
                  <button
                    type="button"
                    onClick={() => onLeadClick(lead)}
                    aria-label={'Abrir ficha de ' + lead.name}
                  >
                    {lead.name}
                  </button>
                  <small>{lead.whatsapp || lead.email}</small>
                </td>
                <td>
                  <select
                    aria-label={'Etapa de ' + lead.name}
                    value={known ? lead.stageId : ''}
                    disabled={!onMove}
                    onChange={(e) => onMove?.(lead, e.target.value)}
                  >
                    {!known && (
                      <option disabled value="">
                        Sem etapa ativa
                      </option>
                    )}
                    {stages.map((stage) => (
                      <option value={stage.id} key={stage.id}>
                        {stage.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td>{lead.interest?.label || '—'}</td>
                <td>{assignees.find((a) => a.id === lead.assigneeId)?.name || '—'}</td>
                <td>{lead.source || '—'}</td>
                <td>
                  {lead.lastInteractionAt ? new Date(lead.lastInteractionAt).toLocaleString('pt-BR') : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <p>Nenhum contato encontrado.</p>}
    </div>
  );
}
