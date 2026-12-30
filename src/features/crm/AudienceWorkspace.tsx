import { SavedAudiences } from './SavedAudiences';
import { useState } from 'react';
import { AppLink } from '../../core/router/router';
import type { CrmState } from './domain';
import {AudienceFilters} from './AudienceFilters';
import {useAudienceFacts} from './useAudienceFacts';
import { emptyFilters, audienceIssue, previewAudience, type Filters } from './audience';
import './list-board.css';
import '../dashboard/portfolio-board.css';

type Choice = { id: string; name: string };
export function AudienceWorkspace({
  state,
  owners,
  canInbox,
  canSchedule,
  canManage,
}: {
  state: CrmState;
  owners: Choice[];
  canInbox: boolean;
  canSchedule: boolean;
  canManage: boolean;
}) {
  const [filters, change] = useState(emptyFilters);
  const {facts,retry}=useAudienceFacts(state,canInbox);
  const [page, setPage] = useState(0);
  function update(key: keyof Filters, value: string) {
    change((f) => ({
      ...f,
      [key]: value,
      ...(key === 'pipeline' ? { stage: '' } : {}),
      ...(key === 'field' ? { value: '',fieldOp:'' } : {}),
      ...(key === 'tags' ? {tag:''} : {}),
      ...(key==='fieldOp'&&['exists','empty'].includes(value)?{value:''}:{}),
    }));
    setPage(0);
  }
  const invalid=audienceIssue(filters,facts);
  const rows = invalid ? [] : previewAudience(state,filters,Date.now(),facts);
  const last = Math.max(0, Math.ceil(rows.length / 40) - 1);
  const current = Math.min(page, last);
  const unique = rows.filter((r) => r.status === 'Número único').length;
  return (
    <section>
    <SavedAudiences state={state} canManage={canManage} invalid={invalid} facts={facts} filters={filters} apply={f=>{change(f);setPage(0)}}>
      <AudienceFilters state={state} owners={owners} canInbox={canInbox} filters={filters} facts={facts} update={update} retry={retry} reset={()=>{change(emptyFilters);setPage(0)}}/>
    </SavedAudiences>
      <div className="hp-board hp-activity hp-audience">
      {invalid ? (
        <p role="alert">{invalid}</p>
      ) : (
        <>
          <p role="status">
            Contatos encontrados: {rows.length} · Números únicos válidos: {unique}
          </p>
          <p>Prévia para revisão. A seleção não confirma consentimento e não envia mensagens.</p>
          <div className="hp-lead-table" role="region" aria-label="Público filtrado" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Contato</th>
                  <th>Origem</th>
                  <th>Telefone</th>
                  <th>Abrir</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(current * 40, current * 40 + 40).map(({ lead, status }) => (
                  <tr key={lead.id}>
                    <td>{lead.name}</td>
                    <td>{lead.source || '—'}</td>
                    <td>{status}</td>
                    <td>
                      {canInbox && (
                        <AppLink href={'/interno/inbox?lead=' + encodeURIComponent(lead.id)}>Inbox</AppLink>
                      )}{' '}
                      {canSchedule && (
                        <AppLink href={'/interno/calendario?lead=' + encodeURIComponent(lead.id)}>
                          Agendar
                        </AppLink>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {last > 0 && (
            <p>
              <button disabled={!current} onClick={() => setPage(current - 1)}>
                Anterior
              </button>{' '}
              {current + 1} / {last + 1}{' '}
              <button disabled={current === last} onClick={() => setPage(current + 1)}>
                Próxima
              </button>
            </p>
          )}
        </>
      )}
      </div>
    </section>
  );
}
