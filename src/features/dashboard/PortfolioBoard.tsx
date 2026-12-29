import { useEffect, useState } from 'react';
import { CATALOG_CHANGED_EVENT, type CatalogRepository } from '../catalog/catalogRepository';
import {
  getDashboardSnapshot,
  type CommercialMetricsProvider,
  type DashboardSnapshot,
} from './dashboardService';
import './portfolio-board.css';

// Adaptação de DashboardV4ConfigurableBoard / KpiCard (6e500d0).
// Os valores disponíveis são definidos pelo provedor da Hárpia.
type Props = { catalogRepository: CatalogRepository; commercialProvider?: CommercialMetricsProvider };
const labels = {
  leads: 'Leads',
  visits: 'Visitas',
  proposals: 'Propostas',
  negotiations: 'Negociações',
  sales: 'Vendas',
  pipelineValue: 'Em negociação',
  ticket: 'Ticket médio',
  conversionRate: 'Conversão',
  activeProducts: 'Imóveis publicados',
  inventoryValue: 'Valor em estoque',
  drafts: 'Rascunhos',
  paused: 'Pausados',
  sold: 'Vendidos',
  inventoryCount: 'Itens em estoque',
  hiddenPublished: 'Publicados fora da vitrine',
};
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
const pref = 'harpia_dashboard_kpis_v1';
const defaults: Key[] = ['leads', 'activeProducts', 'inventoryValue', 'sold'];
function readPreferences(): Key[] {
  try {
    const raw = JSON.parse(localStorage.getItem(pref) || '[]');
    const valid = Array.isArray(raw) ? keys.filter((key) => raw.includes(key)) : [];
    if (valid.length) return valid;
  } catch {
    /* Sem armazenamento, manter a seleção em memória. */
  }
  return defaults;
}

function cardValue(snapshot: DashboardSnapshot, key: Key) {
  const value =
    key === 'activeProducts'
      ? snapshot.catalog.active
      : key in snapshot.catalog
        ? snapshot.catalog[key as keyof DashboardSnapshot['catalog']]
        : snapshot.commercialAvailability[key as keyof DashboardSnapshot['commercial']]
          ? snapshot.commercial[key as keyof DashboardSnapshot['commercial']]
          : null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (['pipelineValue', 'ticket', 'inventoryValue'].includes(key))
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  if (key === 'conversionRate')
    return (value > 1 ? value / 100 : value).toLocaleString('pt-BR', {
      style: 'percent',
      maximumFractionDigits: 2,
    });
  return value.toLocaleString('pt-BR');
}

export function Panel({ title, rows }: { title: string; rows?: { label: string; value: number }[] }) {
  const max = Math.max(1, ...(rows || []).map((r) => r.value));
  return (
    <article>
      <h2>{title}</h2>
      {!rows
        ? 'Fonte indisponível'
        : !rows.length
          ? 'Sem registros'
          : rows.map((row) => (
              <div key={row.label}>
                {row.label} · {row.value}
                <meter aria-label={row.label} min={0} max={max} value={row.value} />
              </div>
            ))}
    </article>
  );
}

export function PortfolioBoard({ catalogRepository, commercialProvider }: Props) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>();
  const [error, setError] = useState(false);
  const [version, refresh] = useState(0);
  const [selected, setSelected] = useState(readPreferences);
  const [draft, edit] = useState<Key[]>();
  const [warning, warn] = useState(false);
  useEffect(() => {
    let active = true,
      seq = 0;
    const load = async () => {
      const current = ++seq;
      try {
        const data = await getDashboardSnapshot(catalogRepository, commercialProvider);
        if (active && current === seq) {
          setSnapshot(data);
          setError(false);
        }
      } catch {
        if (active && current === seq) {
          setSnapshot(undefined);
          setError(true);
        }
      }
    };
    setSnapshot(undefined);
    setError(false);
    void load();
    window.addEventListener(CATALOG_CHANGED_EVENT, load);
    const stop = commercialProvider?.subscribe?.(load);
    return () => {
      active = false;
      stop?.();
      window.removeEventListener(CATALOG_CHANGED_EVENT, load);
    };
  }, [catalogRepository, commercialProvider, version]);
  const a = snapshot?.commercialAvailability;
  const c = snapshot?.commercial;
  return (
    <section className="hp-board">
      <header>
        <h1>Visão da carteira</h1>
        <button onClick={() => refresh((n) => n + 1)}>Atualizar</button>
        <button aria-expanded={!!draft} onClick={() => edit(draft ? undefined : selected)}>
          Ajustar indicadores
        </button>
      </header>
      {draft && (
        <fieldset>
          <legend>Indicadores no painel</legend>
          {keys.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={draft.includes(key)}
                onChange={() => edit(draft.includes(key) ? draft.filter((k) => k !== key) : [...draft, key])}
              />
              {labels[key]}
            </label>
          ))}
          <button
            disabled={!draft.length}
            onClick={() => {
              try {
                localStorage.setItem(pref, JSON.stringify(draft));
                warn(false);
              } catch {
                warn(true);
              }
              setSelected(draft);
              edit(undefined);
            }}
          >
            Salvar
          </button>
          <button onClick={() => edit(undefined)}>Cancelar</button>
        </fieldset>
      )}
      {warning && <p role="status">A seleção vale apenas até recarregar a página.</p>}
      {error ? (
        <p role="alert">Falha ao consultar a carteira. Tente atualizar.</p>
      ) : !snapshot ? (
        <p role="status">Carregando indicadores…</p>
      ) : (
        <>
          <div className="hp-cards">
            {selected.map((key) => {
              const value = cardValue(snapshot, key);
              return (
                <article key={key}>
                  <small>{labels[key]}</small>
                  <strong>{value ?? 'Indisponível'}</strong>
                </article>
              );
            })}
          </div>
          <div className="hp-panels">
            <Panel title="Imóveis por cidade" rows={snapshot.catalog.byCity} />
            <Panel title="Finalidade" rows={snapshot.catalog.byPurpose} />
            <Panel title="Origem dos leads" rows={a?.leadOrigins ? c?.leadOrigins : undefined} />
            <Panel title="Demanda por região" rows={a?.demandByRegion ? c?.demandByRegion : undefined} />
            <Panel
              title="Interesse por imóvel"
              rows={a?.performanceByProduct ? c?.performanceByProduct : undefined}
            />
            <article>
              <h2>Próximas ações</h2>
              {!a?.nextActions
                ? 'Fonte indisponível'
                : !c?.nextActions.length
                  ? 'Sem pendências'
                  : c.nextActions.map((t) => (
                      <p key={t.id}>
                        {t.label}{' '}
                        {t.date && (
                          <time dateTime={t.date}>{new Date(t.date).toLocaleDateString('pt-BR')}</time>
                        )}
                      </p>
                    ))}
            </article>
          </div>
        </>
      )}
    </section>
  );
}
