import { useEffect, useState } from 'react';
import type { CrmService } from '../crm/service';
import { CRM_UPDATED_EVENT } from '../crm/repository';
import { buildPreset, PRESETS, ymd, type PresetKey } from './period';
import { Panel } from './PortfolioBoard';

export function ActivityReport({
  service,
  assignees,
}: {
  service: CrmService;
  assignees: { id: string; name: string }[];
}) {
  const [period, setPeriod] = useState(() => buildPreset('30d'));
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    window.addEventListener(CRM_UPDATED_EVENT, update);
    return () => window.removeEventListener(CRM_UPDATED_EVENT, update);
  }, []);
  const data = service.snapshot();
  const inside = (iso: string) => {
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return false;
    const key = ymd(date);
    return (!period.from || key >= period.from) && (!period.to || key <= period.to);
  };
  const leads = data.leads.filter((l) => inside(l.createdAt));
  const history = data.history
    .filter((h) => inside(h.createdAt))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  function count(labels: string[]) {
    const totals = new Map<string, number>();
    labels.forEach((label) => totals.set(label, (totals.get(label) ?? 0) + 1));
    return [...totals].map(([label, value]) => ({ label, value }));
  }
  const monthly = count(leads.map((l) => ymd(new Date(l.createdAt)).slice(0, 7))).sort((a, b) =>
    a.label.localeCompare(b.label),
  );
  return (
    <section aria-label="Relatório comercial">
      <h2>Atividade comercial</h2>
      <label>
        Período do relatório
        <select value={period.preset} onChange={(e) => setPeriod(buildPreset(e.target.value as PresetKey))}>
          {PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
          <option value="custom">Personalizado</option>
        </select>
      </label>
      {period.preset === 'custom' &&
        (['from', 'to'] as const).map((k) => (
          <label key={k}>
            {k === 'from' ? 'De' : 'Até'}
            <input
              type="date"
              value={period[k] ?? ''}
              onChange={(e) => setPeriod({ ...period, [k]: e.target.value || null })}
            />
          </label>
        ))}
      {period.from && period.to && period.to < period.from ? (
        <p role="alert">A data final deve ser igual ou posterior à inicial.</p>
      ) : (
        <>
          <p>
            {leads.length} {leads.length===1?'novo contato':'novos contatos'} · Mudanças de etapa: {history.filter((h) => h.type === 'stage_changed').length}
          </p>
          <div className="hp-panels">
            <Panel title="Entradas por mês" rows={monthly} />
            <Panel
              title="Funil atual dos novos contatos"
              rows={count(
                leads.map(
                  (l) => data.pipelines.find((p) => p.id === l.pipelineId)?.name || 'Sem funil identificado',
                ),
              )}
            />
            <Panel
              title="Responsável pelos novos contatos"
              rows={count(
                leads.map(
                  (l) => assignees.find((a) => a.id === l.assigneeId)?.name || 'Sem responsável identificado',
                ),
              )}
            />
            <Panel
              title="Origem dos novos contatos"
              rows={count(leads.map((l) => l.source || 'Não informada'))}
            />
            <article>
              <h2>Atividades recentes</h2>
              {!history.length
                ? 'Sem registros'
                : history.slice(0, 8).map((h) => (
                    <p key={h.id}>
                      <time dateTime={h.createdAt}>{new Date(h.createdAt).toLocaleString('pt-BR')}</time> ·{' '}
                      {h.description}
                    </p>
                  ))}
            </article>
          </div>
        </>
      )}
    </section>
  );
}
