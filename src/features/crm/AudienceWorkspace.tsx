import { SavedAudiences } from './SavedAudiences';
import { BroadcastPreview } from './BroadcastPreview';
import { useState } from 'react';
import { AppLink } from '../../core/router/router';
import type { CrmState } from './domain';
import { emptyFilters, previewAudience, type Filters } from './audience';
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
  const [page, setPage] = useState(0);
  function update(key: keyof Filters, value: string) {
    change((f) => ({
      ...f,
      [key]: value,
      ...(key === 'pipeline' ? { stage: '' } : {}),
      ...(key === 'field' ? { value: '' } : {}),
    }));
    setPage(0);
  }
  function select(label: string, key: keyof Filters, options: Choice[]) {
    return (
      <label>
        {label}
        <select value={filters[key]} onChange={(e) => update(key, e.target.value)}>
          <option value="">Todos</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const invalid = filters.from && filters.to && filters.from > filters.to;
  const rows = invalid ? [] : previewAudience(state, filters);
  const last = Math.max(0, Math.ceil(rows.length / 40) - 1);
  const current = Math.min(page, last);
  const unique = rows.filter((r) => r.status === 'Número único').length;
  const sources = [...new Set(state.leads.map((l) => l.source).filter((v): v is string => Boolean(v)))].map(
    (id) => ({ id, name: id }),
  );
  return (
    <section className="hp-board hp-activity hp-audience">
      <header>
        <h1>Públicos</h1><AppLink href="/interno/clientes">Clientes</AppLink>
        <button
          onClick={() => {
            change(emptyFilters);
            setPage(0);
          }}
        >
          Limpar filtros
        </button>
      </header>
      <SavedAudiences canManage={canManage} invalid={!!invalid} filters={filters} apply={f=>{change(f);setPage(0)}}/>
      <fieldset>
        <legend>Segmentação de contatos</legend>
        <label>
          Busca
          <input type="search" value={filters.search} onChange={(e) => update('search', e.target.value)} />
        </label>
        {select('Funil', 'pipeline', state.pipelines)}
        {select(
          'Etapa',
          'stage',
          state.stages.filter((s) => !filters.pipeline || s.pipelineId === filters.pipeline),
        )}
        {select('Origem', 'source', sources)}
        {select('Responsável', 'owner', owners)}
        {select('Tag', 'tag', state.tags)}
        {select('Contato', 'contact', [
          { id: 'email', name: 'Com e-mail' },
          { id: 'phone', name: 'Com telefone' },
        ])}
        {select('Tarefas', 'task', [
          { id: 'open', name: 'Pendentes' },
          { id: 'done', name: 'Concluídas' },
          { id: 'overdue', name: 'Atrasadas' },
          { id: 'none', name: 'Sem tarefas' },
        ])}
        {select(
          'Campo preenchido',
          'field',
          state.customFieldDefinitions.filter((d) => d.active),
        )}
        {filters.field && (
          <label>
            Contém
            <input type="search" value={filters.value} onChange={(e) => update('value', e.target.value)} />
          </label>
        )}
        <label>
          Cadastro desde
          <input type="date" value={filters.from} onChange={(e) => update('from', e.target.value)} />
        </label>
        <label>
          Até
          <input type="date" value={filters.to} onChange={(e) => update('to', e.target.value)} />
        </label>
      </fieldset>
      {invalid ? (
        <p role="alert">O início precisa ser anterior ou igual ao fim.</p>
      ) : (
        <>
          <p role="status">
            Contatos encontrados: {rows.length} · Números únicos válidos: {unique}
          </p>
          <p>Prévia para revisão. A seleção não confirma consentimento e não envia mensagens.</p>
          {canInbox && <BroadcastPreview rows={rows} />}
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
    </section>
  );
}
