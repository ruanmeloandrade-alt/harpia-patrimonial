import {commercialInsights,readSalesSettings,type SalesSettings} from './commercialInsights';
import {CommercialSections,FinancialFields} from './CommercialSections';
import {QueryClientProvider,QueryClient} from "@tanstack/react-query";
import {DrilldownDrawer,indicatorLeads,leadIndicators} from './DrilldownDrawer';
import {usePlatformRuntime} from '../../app/PlatformRuntime';
import {ComparisonWidgetsProvider} from './comparison-widgets';
import {ComparisonWidgetsSection} from './ComparisonWidgetsSection';
import {ComparisonBuilderDialog} from './ComparisonBuilderDialog';
import {Indicators,type KpiCardData} from './indicators';
import {useAuth} from '../../core/auth/AuthProvider';
import { DashboardHeader } from './DashboardHeader';
import { DashboardPeriodPicker, buildPreset } from './DashboardPeriodPicker';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../shared/crm/dialog';
import { Button } from '../../shared/crm/button';
import { IndicatorOptions } from './IndicatorOptions';
import { requireSupabase } from '../../core/supabase/client';
import '../agenda/agenda.css';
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
  revenue: 'Receita',
  commissions: 'Comissões',
  roas: 'ROAS',
  leads: 'Contatos',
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
const legacyKey = 'harpia_dashboard_kpis_v1';
const defaults: Key[] = ['revenue','commissions','roas','leads','sales','conversionRate'];
function readPreferences(pref:string): Key[] {
  try {
    const raw = JSON.parse(localStorage.getItem(pref) || localStorage.getItem(legacyKey) || '[]');
    const valid = Array.isArray(raw) ? [...new Set(raw.filter((key): key is Key => keys.includes(key)))] : [];
    if (valid.length) return localStorage.getItem(pref+':commercial')?valid:[...new Set<Key>(['revenue','commissions','roas',...valid])];
  } catch {
    /* Sem armazenamento, manter a seleção em memória. */
  }
  return defaults;
}

function rawValue(snapshot: DashboardSnapshot,key:Key) {
  const value =
    key === 'activeProducts'
      ? snapshot.catalog.active
      : key in snapshot.catalog
        ? snapshot.catalog[key as keyof DashboardSnapshot['catalog']]
        : snapshot.commercialAvailability[key as keyof DashboardSnapshot['commercial']]
          ? snapshot.commercial[key as keyof DashboardSnapshot['commercial']]
          : null;
  return typeof value==='number'&&Number.isFinite(value)?value:null;
}
function cardValue(snapshot: DashboardSnapshot,key:Key){
  const value=rawValue(snapshot,key);
  if(value===null)return null;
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
  const [period,setPeriod]=useState(()=>buildPreset('30d'));
  const [last,setLast]=useState(()=>new Date().toISOString());
  const [syncError,setSyncError]=useState(false);
  const uid=useAuth().user?.id;
  const pref=legacyKey+':'+uid;
  const [selected, setSelected] = useState(()=>readPreferences(pref));
  const [settings,setSettings]=useState(()=>readSalesSettings(pref+':sources'));
  const [mapping,mapFields]=useState(settings);
  const [group,openGroup]=useState<{title:string;ids:string[]}>();
  useEffect(()=>{setSettings(readSalesSettings(pref+':sources'));openGroup(undefined)},[pref]);
  useEffect(()=>{openGroup(undefined)},[period]);
  function saveSettings(next:SalesSettings){
    setSettings(next);
    try{if(uid)localStorage.setItem(pref+':sources',JSON.stringify(next));else warn(true);}catch{warn(true);}
  }
  const [draft, edit] = useState<Key[]>();
  const [focusKey, focus] = useState<Key>();
  const [previous, remember] = useState<Key[]>();
  useEffect(()=>{
    setSelected(readPreferences(pref)); edit(undefined); remember(undefined); focus(undefined);
  },[pref]);
  const runtime=usePlatformRuntime();
  const [client]=useState(()=>new QueryClient({defaultOptions:{mutations:{retry:false}}}));
  const [details,showDetails]=useState<Key|null>(null);
  const leads=details&&runtime.crmService?indicatorLeads(runtime.crmService.snapshot(),runtime.assignees,details,period):[];
  const [comparing,setComparing]=useState(false);
  const [warning, warn] = useState(false);
  function save(next:Key[],undo?:Key[]){
    if(!next.length)return;
    try {
      if (!uid) throw Error('Sem usuário ativo');
      localStorage.setItem(pref, JSON.stringify(next));
      localStorage.setItem(pref+':commercial','1');
      warn(false);
    } catch { warn(true); }
    setSelected(next);
    remember(undo);
    edit(undefined);
    focus(undefined);
  }
  useEffect(() => {
    let active = true,
      seq = 0;
    const load = async () => {
      const current = ++seq;
      try {
        const data = await getDashboardSnapshot(catalogRepository, commercialProvider);
        let failed=false;
        if(commercialProvider){
          const {data:{session}}=await requireSupabase().auth.getSession();
          const qs=new URLSearchParams();
          if(period.from)qs.set('from',period.from);
          if(period.to)qs.set('to',period.to);
          try{
            if(!session)throw new Error('Sessão indisponível');
            const res=await fetch('/api/crm/resumo?'+qs.toString(),{headers:{Authorization:'Bearer '+session.access_token},redirect:'error',cache:'no-store'});
            if(!res.ok)throw new Error('Consulta indisponível');
            const result=await res.json();
            if(!Number.isInteger(result.count)||!Number.isInteger(result.totals?.won))throw new Error('Resposta inesperada');
            Object.assign(data.commercial,{leads:result.count,sales:result.totals.won,conversionRate:result.count?result.totals.won/result.count:0,leadOrigins:result.origins,pipelineValue:result.pipelineValue,proposals:result.proposals,negotiations:result.negotiations});
            Object.assign(data.commercialAvailability,{leads:true,sales:true,conversionRate:true,leadOrigins:true,pipelineValue:true,proposals:true,negotiations:true});
          }catch{ failed=true;for(const k of ['leads','sales','conversionRate','leadOrigins','pipelineValue','negotiations','proposals'] as const)data.commercialAvailability[k]=false; }
        }
        if (active && current === seq) {
          setSyncError(failed);
          setLast(new Date().toISOString());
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
  }, [catalogRepository, commercialProvider, version, period]);
  const crm=runtime.crmService&&!runtime.operationalError&&!runtime.operationalLoading&&commercialProvider&&!syncError?runtime.crmService.snapshot():undefined;
  const insight=crm?commercialInsights(crm,period,settings):undefined;
  const consistent=insight&&snapshot?.commercialAvailability.leads&&insight.count===snapshot.commercial.leads&&insight.won===snapshot.commercial.sales?insight:undefined;
  const financial=(key:Key)=>key==='revenue'||key==='commissions'||key==='roas'?consistent?.[key]??null:undefined;
  const cards:KpiCardData[]=snapshot?keys.flatMap(key=>{
    const metric=financial(key);
    const value=metric===undefined?rawValue(snapshot,key):metric;
    return value===null?[]:[{kpi_key:key,label:labels[key],value,source_label:key==='activeProducts'||key in snapshot.catalog?'Imóveis':'CRM',
      unit:key==='conversionRate'?'percent':['revenue','commissions','pipelineValue','ticket','inventoryValue'].includes(key)?'currency_brl':'count'}];
  }):[];
  const a = snapshot?.commercialAvailability;
  const c = snapshot?.commercial;
  return (
    <QueryClientProvider client={client}><Indicators.Provider value={cards}><ComparisonWidgetsProvider key={uid}><section className="hp-board hp-overview">
      {details&&<DrilldownDrawer open onOpenChange={o=>{if(!o)showDetails(null)}} title={labels[details]} subtitle={period.label} leads={leads}/>}
      {group&&crm&&consistent&&<DrilldownDrawer open onOpenChange={o=>{if(!o)openGroup(undefined)}} title={group.title} subtitle={period.label}
        leads={indicatorLeads(crm,runtime.assignees,'leads',period).filter(l=>group.ids.includes(l.lead_id))}/>}
      <ComparisonBuilderDialog open={comparing} onOpenChange={setComparing}/>
      <div className="hp-agenda">
       <DashboardHeader metrics={{read_status:error||syncError?'error':snapshot?'success':'loading',read_at:last,period_label:period.label,leads_loaded:snapshot?.commercialAvailability.leads?snapshot.commercial.leads:0}}
         onSync={()=>refresh(n=>n+1)} onEdit={()=>{mapFields(settings);focus(undefined);edit(selected)}} onPrint={()=>window.print()} syncBusy={!snapshot&&!error}
         syncMessage={syncError?'Falha ao conferir o período. Atualize a consulta.':undefined}
         periodSlot={<DashboardPeriodPicker value={period} onChange={setPeriod}/>}/>
      </div>
      {draft && (
        <Dialog open onOpenChange={o=>{if(!o)edit(undefined)}}><DialogContent className="sm:max-w-3xl max-h-[92dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Personalizar painel</DialogTitle><DialogDescription>Adicionar KPIs à Dashboard</DialogDescription></DialogHeader>
          <FinancialFields state={crm} draft={mapping} change={mapFields}/>
          <fieldset className="grid gap-3 sm:grid-cols-2">
          {(focusKey?[focusKey,...keys.filter(k=>k!==focusKey)]:keys).map((key) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                autoFocus={key===focusKey}
                checked={draft.includes(key)}
                onChange={() => edit(draft.includes(key) ? draft.filter((k) => k !== key) : [...draft, key])}
              />
              {labels[key]}
            </label>
          ))}
          </fieldset><div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={cards.length<2} onClick={()=>{edit(undefined);setComparing(true)}}>Novo gráfico comparativo</Button><Button variant="outline" onClick={()=>edit(undefined)}>Cancelar</Button><Button disabled={!draft.length} onClick={()=>{save(draft);saveSettings(mapping)}}>Salvar ({draft.length})</Button></div></DialogContent></Dialog>
      )}
      {previous && <div className="hp-agenda" role="status">Indicador removido. <Button variant="link" onClick={()=>save(previous)}>Desfazer</Button></div>}
      {warning && <p role="status">A seleção vale apenas até recarregar a página.</p>}
      {error ? (
        <p role="alert">Falha ao consultar a carteira. Tente atualizar.</p>
      ) : !snapshot ? (
        <p role="status">Carregando indicadores…</p>
      ) : (
        <>
          <div className="hp-cards">
            {selected.map((key) => {
              const metric=financial(key);
              const value=metric===undefined?cardValue(snapshot,key):metric===null?'Sem dados':
                key==='roas'?metric.toLocaleString('pt-BR',{maximumFractionDigits:2})+'×':metric.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
              return (
                <article key={key}><IndicatorOptions label={labels[key]} onConfigure={()=>{mapFields(settings);focus(key);edit(selected)}}
                  onRemove={selected.length>1?()=>save(selected.filter(k=>k!==key),selected):undefined}/>
                  {leadIndicators.has(key)&&value!==null&&runtime.crmService?
                    <button type="button" className="hp-kpi-detail" aria-label={'Detalhar '+labels[key]} onClick={()=>showDetails(key)}>
                     <small>{labels[key]}</small><strong>{value}</strong>
                    </button>:<><small>{labels[key]}</small><strong>{value??'Indisponível'}</strong></>}
                </article>
              );
            })}
          </div>
          {crm&&consistent?<CommercialSections state={crm} stats={consistent} settings={settings} save={saveSettings}
            details={(title,ids)=>openGroup({title,ids})}/>:commercialProvider&&<p role="status">Aguardando a conferência dos dados comerciais do período.</p>}
          <div className="hp-agenda"><ComparisonWidgetsSection/></div>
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
    </section></ComparisonWidgetsProvider></Indicators.Provider></QueryClientProvider>
  );
}
