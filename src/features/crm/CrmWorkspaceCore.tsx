import {useAuth} from '../../core/auth/AuthProvider';
import {duplicateTriggerDraft,movePipeline,orderedPipelines} from './funnelActions';
import {openingStage,unassignedLeads} from './funnelTotals';
import {prepareStageFilters} from '../automations/stageRules';
import {NewPipelineDialog,NewLeadDialog} from './FunnelDialogs';
import { FunnelHeader } from './FunnelHeader';
import { ListBoard, useFunnelView, matchesContact } from './ListBoard';
import { manualContactPhone } from './manualContactPhone';
import {
  DragEvent as ReactDragEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CrmId,
  CrmState,
  CustomFieldDefinition,
  CustomFieldType,
  InterestType,
  Lead,
  PipelineStage,
} from './domain';
import { BrowserCrmRepository } from './repository';
import { CrmIntegrityError, CrmService } from './service';
import type { CatalogRepository } from '../catalog/catalogRepository';
import type { InboxService } from '../inbox/service';
import { useAppRouter } from '../../core/router/router';
import { LeadProductsPanel } from './LeadProductsPanel';
import { PipelineTriggerPicker } from './PipelineTriggerPicker';
import { PipelineTriggerConfigPanel } from './PipelineTriggerConfigPanel';
import {
  pipelineActionLabel,
  type PipelineActionCatalogItem,
} from '../automations/pipelineActionCatalog';
import { listSalesBots } from '../salesbot/repository';
import {
  createPipelineAutomationConfirmed,
  deletePipelineAutomation,
  deletePipelineAutomationsForPipeline,
  deletePipelineAutomationsForStage,
  listPipelineAutomations,
  updatePipelineAutomationConfirmed,
} from '../automations/repository';
import type { PipelineTriggerAction, PipelineTriggerEvent } from '../automations/types';
import { useF05StorageListener } from '../automations/useF05StorageListener';
import { formatRuntimeDateTime } from '../settings/runtime-preferences';
import { isSupabaseConfigured, supabase } from '../../core/supabase/client';
import styles from './crm.module.css';

export interface AssigneeOption {
  id: string;
  name: string;
}

export interface CrmWorkspaceProps {
  service?: CrmService;
  assignees?: AssigneeOption[];
  canManage?: boolean;
  catalogRepository?: CatalogRepository;
  inboxService?: InboxService;
}

const emptyMessage = 'Nenhum dado real cadastrado ainda.';
const interestTypes: Array<{ value: InterestType; label: string }> = [
  { value: 'property', label: 'Imóvel' },
  { value: 'product', label: 'Produto' },
  { value: 'service', label: 'Serviço' },
  { value: 'other', label: 'Outro' },
];
const customFieldTypes: Array<{ value: CustomFieldType; label: string }> = [
  { value: 'text', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'currency', label: 'Valor' },
  { value: 'date', label: 'Data' },
  { value: 'datetime', label: 'Data e hora' },
  { value: 'boolean', label: 'Sim/Não' },
  { value: 'select', label: 'Lista, uma opção' },
  { value: 'multiselect', label: 'Lista, múltiplas opções' },
];

const pipelineTriggerEventLabels: Record<PipelineTriggerEvent, string> = {
  enter: 'Lead entrou na etapa',
  created_or_moved: 'Lead criado ou movido para etapa',
  leave: 'Lead saiu da etapa',
  created: 'Lead criado no funil',
  time: 'Lead está há X tempo na etapa',
  salesbot_done: 'SalesBot concluiu',
  salesbot_failed: 'SalesBot falhou',
  ai_done: 'Evento legado indisponível',
  tag_added: 'Tag adicionada',
  field_changed: 'Campo personalizado alterado',
  assignee_changed: 'Responsável pelo lead mudou',
  hours_before_datetime: 'Horas antes de um campo de data/hora',
  daily_time: 'Todo dia em um horário fixo',
  specific_datetime: 'Em uma data e hora específicas',
  inbound_webhook: 'Webhook recebido',
};

export function CrmWorkspace({
  service: injectedService,
  assignees = [],
  canManage = true,
  catalogRepository,
  inboxService,
}: CrmWorkspaceProps) {
  const { navigate } = useAppRouter();
  const service = useMemo(
    () => injectedService ?? new CrmService(new BrowserCrmRepository()),
    [injectedService],
  );
  const initialSnapshot = useMemo(() => service.snapshot(), [service]);
  const [state, setState] = useState<CrmState>(() => initialSnapshot);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | undefined>(
    () => initialSnapshot.pipelines.find((pipeline) => pipeline.active)?.id ?? initialSnapshot.pipelines[0]?.id,
  );
  const [selectedLeadId, setSelectedLeadId] = useState<string | undefined>();
  const [feedback, setFeedback] = useState('');
  const [automationOpen, setAutomationOpen] = useState(()=>canManage && new URLSearchParams(window.location.search).get('automacoes')==='1');
  const [pipelineModalOpen, setPipelineModalOpen] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [automationRevision, setAutomationRevision] = useState(0);
  const [triggerModalStageId, setTriggerModalStageId] = useState('');
  const [editingTriggerId, setEditingTriggerId] = useState('');
  const savingTrigger = useRef(false);
  const applyRequestId = useRef(globalThis.crypto.randomUUID());
  const [triggerEvent, setTriggerEvent] = useState<PipelineTriggerEvent>('created_or_moved');
  const [triggerValue, setTriggerValue] = useState('');
  const [triggerDurationAmount, setTriggerDurationAmount] = useState('30');
  const [triggerDurationUnit, setTriggerDurationUnit] = useState<'m' | 'h' | 'd'>('m');
  const [triggerAction, setTriggerAction] = useState<PipelineTriggerAction>('move_stage');
  const [triggerResourceId, setTriggerResourceId] = useState('');
  const [triggerTargetStageId, setTriggerTargetStageId] = useState('');
  const [triggerActionConfig, setTriggerActionConfig] = useState<Record<string, string>>({});
  const [triggerPickerStageId, setTriggerPickerStageId] = useState('');
  const [triggerPickerSearch, setTriggerPickerSearch] = useState('');
  const [triggerCatalogSelection, setTriggerCatalogSelection] = useState('');
  const [catalogChoices, setCatalogChoices] = useState<Array<{ id: string; label: string }>>([]);

  useF05StorageListener(() => setAutomationRevision((value) => value + 1));

  useEffect(() => {
    let active = true;
    if (!catalogRepository) {
      setCatalogChoices([]);
      return () => { active = false; };
    }
    catalogRepository.list({}).then((items) => {
      if (!active) return;
      setCatalogChoices(items.filter((item) => !item.deletedAt).map((item) => ({
        id: item.id,
        label: item.code ? `${item.name} · ${item.code}` : item.name,
      })));
    }).catch(() => {
      if (active) setCatalogChoices([]);
    });
    return () => { active = false; };
  }, [catalogRepository]);

  const refresh = (message?: string) => {
    const snapshot = service.snapshot();
    setState(snapshot);
    if (message) setFeedback(message);

    if (selectedPipelineId && !snapshot.pipelines.some((pipeline) => pipeline.id === selectedPipelineId)) {
      setSelectedPipelineId(snapshot.pipelines.find((pipeline) => pipeline.active)?.id ?? snapshot.pipelines[0]?.id);
    }
    if (selectedLeadId && !snapshot.leads.some((lead) => lead.id === selectedLeadId)) {
      setSelectedLeadId(undefined);
    }
  };

  const run = (action: () => void, success: string) => {
    try {
      action();
      refresh(success);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível concluir a ação.');
    }
  };

  const [view,setView] = useFunnelView();
  const [query,setQuery] = useState('');
  const [order,setOrder] = useState('contact');
  const visible = state.leads.filter(lead=>matchesContact(lead,query) || (!!query.trim() && state.tags.some(tag=>lead.tagIds.includes(tag.id)&&tag.name.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'))))).sort((a,b)=>{
    const stamp=(l:Lead)=>Date.parse(order==='contact'?l.lastInteractionAt||l.createdAt:l.createdAt);
    return order==='old'?stamp(a)-stamp(b):stamp(b)-stamp(a);
  });
  const selectedPipeline = state.pipelines.find((pipeline) => pipeline.id === selectedPipelineId);
  const stages = selectedPipeline ? service.getStages(selectedPipeline.id) : [];
  const pending=selectedPipeline?unassignedLeads(visible,selectedPipeline.id,stages):[];
  const operator=useAuth().user?.id;
  const orderKey=operator?'harpia:funnelOrder:'+operator:'';
  const [funnelOrder,setFunnelOrder]=useState<{key:string;ids:unknown}>({key:'',ids:[]});
  useEffect(()=>{
    let ids:unknown=[];
    try {if(orderKey)ids=JSON.parse(localStorage.getItem(orderKey)??'[]');} catch { /* ordem original */ }
    setFunnelOrder({key:orderKey,ids});
  },[orderKey]);
  const pipelines=orderedPipelines(state.pipelines,funnelOrder.key===orderKey?funnelOrder.ids:[]);
  function reorderPipeline(id:string,step:-1|1){
    if(!canManage||!orderKey)return;
    const ids=movePipeline(pipelines.map(p=>p.id),id,step);
    setFunnelOrder({key:orderKey,ids});
    try{localStorage.setItem(orderKey,JSON.stringify(ids));}
    catch{setFeedback('A ordem dos funis vale apenas nesta sessão.');}
  }
  const boardRef=useRef<HTMLDivElement>(null);
  const prefsKey=operator&&selectedPipeline?'harpia:stage:'+operator+':'+selectedPipeline.id:'';
  const [stagePref,setStagePref]=useState({key:'',id:''});
  const stageIds=stages.map(s=>s.id);
  const stageAtOpen=openingStage(stageIds,stagePref.key===prefsKey?stagePref.id:null);
  const setStageAtOpen=(id:string)=>{
    if(!prefsKey)return;
    const next=openingStage(stageIds,id);
    setStagePref({key:prefsKey,id:next});
    try{if(next)localStorage.setItem(prefsKey,next);else localStorage.removeItem(prefsKey)}catch{setFeedback('Esta preferência vale apenas durante a sessão.')}
  };
  useEffect(()=>{
    let id='';
    try{if(prefsKey)id=localStorage.getItem(prefsKey)||''}catch{ /* preferência apenas na sessão */ }
    setStagePref({key:prefsKey,id});
  },[prefsKey]);
  useEffect(()=>{
    const board=boardRef.current;
    if(!board||stagePref.key!==prefsKey)return;
    const frame=requestAnimationFrame(()=>{
      const col=Array.from(board.querySelectorAll<HTMLElement>('[data-stage-id]')).find(el=>el.dataset.stageId===stageAtOpen);
      const left=col?col.getBoundingClientRect().left-board.getBoundingClientRect().left+board.scrollLeft:0;
      board.scrollTo({left:Math.max(0,left),behavior:'instant'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[prefsKey,stageAtOpen,stagePref.key,view,automationOpen,stageIds.length]);
  const selectedLead = state.leads.find((lead) => lead.id === selectedLeadId);
  const pipelineTriggers = useMemo(
    () => selectedPipeline ? listPipelineAutomations(selectedPipeline.id) : [],
    [selectedPipeline?.id, automationRevision],
  );
  const salesBots = useMemo(() => listSalesBots(), [automationRevision]);
  const aiAgents: {id:string; name:string}[] = [];

  const handleCreatePipeline = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('pipelineName') ?? '');
    try {
      const pipeline = service.createPipeline(name,true);
      setSelectedPipelineId(pipeline.id);
      setSelectedLeadId(undefined);
      setPipelineModalOpen(false);
      event.currentTarget.reset();
      refresh('Funil criado.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar o funil.');
    }
  };

  const handleCreateStage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPipeline) return;
    const form = new FormData(event.currentTarget);
    try {
      service.createStage(selectedPipeline.id, String(form.get('stageName') ?? ''));
      event.currentTarget.reset();
      refresh('Etapa criada.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar a etapa.');
    }
  };

  const openTriggerPicker = (stageId: string) => {
    setTriggerPickerStageId(stageId);
    setTriggerPickerSearch('');
  };

  const openTriggerModal = (stageId: string, triggerId?: string, duplicate=false) => {
    if (!canManage || savingTrigger.current) return;
    applyRequestId.current = globalThis.crypto.randomUUID();
    const current = triggerId ? pipelineTriggers.find((item) => item.id === triggerId) : undefined;
    if (duplicate && !current?.pipeline) return;
    const meta = duplicate && current?.pipeline ? duplicateTriggerDraft(current.pipeline) : current?.pipeline;

    setTriggerModalStageId(stageId);
    setEditingTriggerId(duplicate?'':current?.id ?? '');
    setTriggerEvent(meta?.event ?? 'created_or_moved');
    setTriggerAction(meta?.action ?? 'move_stage');
    setTriggerResourceId(meta?.resourceId ?? '');
    setTriggerTargetStageId(meta?.targetStageId ?? '');
    setTriggerValue(meta?.event === 'time' ? '' : meta?.value ?? '');
    setTriggerActionConfig(Object.fromEntries(
      Object.entries(meta?.actionConfig ?? {}).map(([key, value]) => [key, String(value ?? '')]),
    ));
    setTriggerCatalogSelection(meta?.event === 'inbound_webhook' ? 'receive_webhook' : meta?.action ?? 'move_stage');

    const duration = meta?.event === 'time' ? String(meta.value ?? '30m').match(/^(\d+)\s*([mhd])/i) : null;
    setTriggerDurationAmount(duration?.[1] ?? '30');
    setTriggerDurationUnit((duration?.[2]?.toLowerCase() as 'm' | 'h' | 'd') ?? 'm');
  };

  const selectTriggerCatalogItem = (item: PipelineActionCatalogItem) => {
    const stageId = triggerPickerStageId;
    if (!canManage || !stageId || savingTrigger.current) return;
    applyRequestId.current = globalThis.crypto.randomUUID();
    setTriggerPickerStageId('');
    setTriggerPickerSearch('');
    setTriggerModalStageId(stageId);
    setEditingTriggerId('');
    setTriggerCatalogSelection(item.id);
    setTriggerActionConfig({});
    setTriggerResourceId('');
    setTriggerTargetStageId('');
    setTriggerDurationAmount('30');
    setTriggerDurationUnit('m');

    if (item.id === 'receive_webhook') {
      const cryptoApi = globalThis.crypto;
      const token = cryptoApi?.randomUUID
        ? cryptoApi.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
      setTriggerEvent('inbound_webhook');
      setTriggerValue(token);
      setTriggerTargetStageId(stageId);
      setTriggerAction('move_stage');
    } else {
      setTriggerEvent('created_or_moved');
      setTriggerValue('');
      setTriggerAction(item.id as PipelineTriggerAction);
    }
  };

  const setTriggerConfig = (key: string, value: string) => {
    setTriggerActionConfig((current) => ({ ...current, [key]: value }));
  };

  const closeTriggerModal = () => {
    setTriggerModalStageId('');
    setEditingTriggerId('');
    setTriggerCatalogSelection('');
    setTriggerActionConfig({});
  };

  const handleAddTrigger = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPipeline || !canManage || !triggerModalStageId) return;
    if (savingTrigger.current) return;
    const value = triggerEvent === 'time'
      ? `${Math.max(1, Number(triggerDurationAmount) || 1)}${triggerDurationUnit}`
      : triggerValue;

    const applyExisting = triggerActionConfig.applyExisting === '1';
    const persistedActionConfig = prepareStageFilters(triggerActionConfig);
    savingTrigger.current = true;
    delete persistedActionConfig.applyExisting;

    const input = {
      pipelineId: selectedPipeline.id,
      event: triggerEvent,
      stageId: triggerModalStageId,
      value,
      action: triggerAction,
      targetStageId: triggerTargetStageId,
      resourceId: triggerResourceId,
      actionConfig: persistedActionConfig,
    };

    try {
      const saved = editingTriggerId
        ? await updatePipelineAutomationConfirmed(editingTriggerId, input)
        : await createPipelineAutomationConfirmed(input);
      setEditingTriggerId(saved.id);

      if (applyExisting) {
        if (!isSupabaseConfigured || !supabase) throw new Error('Supabase indisponível para aplicar o gatilho aos leads atuais.');
        const { data, error } = await supabase.functions.invoke('automation-apply-existing', {
          body: { automationId: saved.id, requestId: applyRequestId.current },
        });
        if (error) throw error;
        if (data && data.ok === false) throw new Error(String(data.message ?? 'Não foi possível aplicar o gatilho aos leads atuais.'));
        if (Number(data?.failed ?? 0) > 0) throw new Error('O gatilho foi salvo, mas houve falhas na aplicação. Verifique o histórico antes de repetir.');
      }

      setAutomationRevision((value) => value + 1);
      setFeedback(applyExisting
        ? (editingTriggerId ? 'Gatilho atualizado e aplicado aos leads desta etapa.' : 'Gatilho adicionado e aplicado aos leads desta etapa.')
        : (editingTriggerId ? 'Gatilho atualizado.' : 'Gatilho adicionado à etapa.'));
      closeTriggerModal();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível salvar o gatilho.');
    } finally {
      savingTrigger.current = false;
    }
  };

  const removeTrigger = (id: string, confirmDelete = true) => {
    if (!canManage) return;
    if (confirmDelete && !window.confirm('Excluir este gatilho do funil?')) return;

    try {
      deletePipelineAutomation(id);
      setAutomationRevision((value) => value + 1);
      setFeedback('Gatilho excluído.');
      if (editingTriggerId === id) closeTriggerModal();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível excluir o gatilho.');
    }
  };

  const handleCreateLead = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const stageId = String(form.get('stageId') ?? '') || undefined;
    const interestType = String(form.get('interestType') ?? '') as InterestType | '';
    const interestLabel = String(form.get('interestLabel') ?? '').trim();
    const interestReferenceId = String(form.get('interestReferenceId') ?? '').trim();

    try {
      const raw=String(form.get('value')??'').trim().replace(/^R\$\s*/,'');
      const value=!raw?undefined:Number(raw.includes(',')?raw.replaceAll('.','').replace(',','.'):raw);
      if(value!==undefined && (!Number.isFinite(value)||value<0)) throw new Error('Valor inválido.');
      if(!String(form.get('name')??'').trim())throw new Error('Informe o nome.');
      const lead = service.createLead({
        sourceMetadata:value===undefined?undefined:{value},
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        whatsapp: manualContactPhone(String(form.get('whatsapp') ?? '')) ?? '',
        source: String(form.get('source') ?? ''),
        pipelineId: selectedPipeline?.id,
        stageId,
        interest: interestType
          ? {
              type: interestType,
              label: interestLabel || undefined,
              referenceId: interestReferenceId || undefined,
            }
          : undefined,
      });
      setSelectedLeadId(lead.id);
      setLeadModalOpen(false);
      event.currentTarget.reset();
      refresh('Lead criado sem disparar mensagem automática.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar o lead.');
    }
  };

  const moveStage = (stage: PipelineStage, direction: -1 | 1) => {
    if (!selectedPipeline) return;
    const current = service.getStages(selectedPipeline.id);
    const index = current.findIndex((item) => item.id === stage.id);
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const ids = current.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => service.reorderStages(selectedPipeline.id, ids), 'Ordem das etapas atualizada.');
  };

  const renamePipeline = () => {
    if (!selectedPipeline) return;
    const name = window.prompt('Novo nome do funil', selectedPipeline.name);
    if (name === null) return;
    run(() => service.renamePipeline(selectedPipeline.id, name), 'Funil renomeado.');
  };

  const duplicatePipeline = () => {
    if (!selectedPipeline) return;
    try {
      const copy = service.duplicatePipeline(selectedPipeline.id);
      setSelectedPipelineId(copy.id);
      setSelectedLeadId(undefined);
      refresh('Funil duplicado com a mesma estrutura de etapas. Leads não foram copiados.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível duplicar o funil.');
    }
  };

  const deletePipeline = () => {
    if (!selectedPipeline) return;
    if (!window.confirm(`Excluir o funil “${selectedPipeline.name}”?`)) return;
    try {
      service.removePipeline(selectedPipeline.id);
      deletePipelineAutomationsForPipeline(selectedPipeline.id);
      setAutomationRevision((value) => value + 1);
      setSelectedLeadId(undefined);
      setAutomationOpen(false);
      refresh('Funil excluído.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível excluir o funil.');
    }
  };

  const renameStage = (stage: PipelineStage) => {
    const name = window.prompt('Novo nome da etapa', stage.name);
    if (name === null) return;
    run(() => service.renameStage(stage.id, name), 'Etapa renomeada.');
  };

  const removeStage = (stage: PipelineStage) => {
    const confirmed = window.confirm(
      `Remover a etapa “${stage.name}”? A exclusão só será permitida se não houver leads nela.`,
    );
    if (!confirmed) return;
    try {
      service.removeStage(stage.id);
      deletePipelineAutomationsForStage(stage.id);
      setAutomationRevision((value) => value + 1);
      refresh('Etapa removida.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível remover a etapa.');
    }
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>, stageId: CrmId) => {
    event.preventDefault();
    const leadId = event.dataTransfer.getData('text/harpia-lead');
    if (!canManage || !leadId || !stages.some(s=>s.id===stageId) ||
        !state.leads.some(l=>l.id===leadId&&l.pipelineId===selectedPipeline?.id)) return;
    run(() => service.moveLead(leadId, stageId), 'Lead movido de etapa.');
  };

  return (
    <section className={styles.workspace} aria-label="Funis de vendas Hárpia">
      <div className={styles.crmPro}>
        <FunnelHeader
          stageAtOpen={stageAtOpen} setStageAtOpen={setStageAtOpen}
          onMove={canManage?reorderPipeline:undefined}
          funnels={pipelines.map(p=>{
            const pipelineStages=state.stages.filter(s=>s.pipelineId===p.id);
            return {...p,pending:unassignedLeads(state.leads,p.id,pipelineStages),
              stages:pipelineStages.map(s=>({...s,leads:state.leads.filter(l=>l.stageId===s.id&&l.pipelineId===p.id)}))};
          })}
          funnelId={selectedPipelineId} setFunnelId={id=>{setSelectedPipelineId(id);setSelectedLeadId(undefined);setAutomationOpen(false);}}
          onCreate={()=>setPipelineModalOpen(true)}
          onDelete={id=>{if(canManage && window.confirm("Excluir o funil vazio?"))run(()=>service.removePipeline(id),'Funil removido.');}}
          onRename={(id,name)=>{if(canManage)run(()=>service.renamePipeline(id,name),'Funil renomeado.');}}
          view={view} setView={setView} query={query} setQuery={setQuery} order={order} setOrder={setOrder}
          openNewLead={()=>{setFeedback('');setLeadModalOpen(true)}} canManage={canManage}
          editing={automationOpen} onDuplicate={duplicatePipeline} onExit={()=>setAutomationOpen(false)}
          enterAutomatize={()=>setAutomationOpen(true)}
        />

        {feedback && (
          <div className={styles.feedback} role="status">
            {feedback}
            <button type="button" onClick={() => setFeedback('')} aria-label="Fechar aviso">×</button>
          </div>
        )}

        {selectedPipeline ? (
          <>
            {automationOpen ? (
              <section className={styles.crmAutomationToolbar}>
                {canManage ? (
                  <div className={styles.crmAutomationTools}>
                    <button type="button" className={styles.dangerAction} onClick={deletePipeline}>Excluir funil</button>
                    <form onSubmit={handleCreateStage}>
                      <input name="stageName" required placeholder="Nome da nova etapa" />
                      <button type="submit">+ Etapa</button>
                    </form>
                  </div>
                ) : null}

              </section>
            ) : null}

            {!automationOpen && view==='list' ?
              <ListBoard stages={stages} leads={visible.filter(l=>l.pipelineId===selectedPipeline.id)}
                assignees={assignees} onLeadClick={lead=>setSelectedLeadId(lead.id)}
                onMove={canManage ? (lead,stageId)=>run(()=>service.moveLead(lead.id,stageId),'Lead movido de etapa.') : undefined} /> :
            <div ref={boardRef} className={automationOpen ? `${styles.kanban} ${styles.kanbanAutomationMode}` : styles.kanban}>
              {!automationOpen && pending.length>0 && (
                <section className={styles.column} aria-label="Leads sem etapa">
                  <div className={styles.columnHeader}>
                    <div><strong>Sem etapa</strong><span>{pending.length} {pending.length===1?'lead':'leads'}</span></div>
                  </div>
                  <div className={styles.leadList}>
                    {pending.map(lead=>(
                      <LeadCard key={lead.id} lead={lead} state={state} assignees={assignees}
                        canMove={canManage && stages.length>0} selected={lead.id===selectedLeadId}
                        onSelect={()=>setSelectedLeadId(lead.id)} />
                    ))}
                  </div>
                </section>
              )}
              {stages.length === 0 ? (
                <div className={styles.crmEmptyBoard}>
                  <div>
                    <strong>Este funil ainda não tem etapas</strong>
                    <span>{automationOpen ? 'Use “+ Etapa” acima para montar a pipeline.' : 'Clique em Automatize e adicione a primeira etapa.'}</span>
                  </div>
                </div>
              ) : stages.map((stage) => {
                const leads = visible.filter((lead) => lead.pipelineId === selectedPipeline.id && lead.stageId === stage.id);
                const stageTriggers = pipelineTriggers.filter((item) => item.pipeline?.stageId === stage.id);

                return (
                  <div
                    data-stage-id={stage.id}
                    className={automationOpen ? `${styles.column} ${styles.columnAutomation}` : styles.column}
                    key={stage.id}
                    onDragOver={(event) => { if (canManage && !automationOpen) event.preventDefault(); }}
                    onDrop={(event) => { if (!automationOpen) handleDrop(event, stage.id); }}
                  >
                    <div className={styles.columnHeader}>
                      <div>
                        {automationOpen && canManage ? (
                          <button
                            type="button"
                            aria-label={`Adicionar gatilho em ${stage.name}`}
                            style={{ display: 'flex', alignItems: 'center', gap: 'inherit', border: 0, padding: 0, background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                            onClick={(event) => {
                              event.stopPropagation();
                              openTriggerPicker(stage.id);
                            }}
                          >
                            <strong>{stage.name}</strong>
                            <span>{stageTriggers.length} gatilho{stageTriggers.length === 1 ? '' : 's'}</span>
                          </button>
                        ) : (
                          <>
                            <strong>{stage.name}</strong>
                            <span>
                              {automationOpen
                                ? `${stageTriggers.length} gatilho${stageTriggers.length === 1 ? '' : 's'}`
                                : `${leads.length} lead${leads.length === 1 ? '' : 's'}`}
                            </span>
                          </>
                        )}
                      </div>
                      {canManage && automationOpen ? (
                        <div className={styles.stageActions}>
                          <button type="button" onClick={() => renameStage(stage)} title="Renomear etapa">✎</button>
                          <button type="button" onClick={() => moveStage(stage, -1)} title="Mover para esquerda">←</button>
                          <button type="button" onClick={() => moveStage(stage, 1)} title="Mover para direita">→</button>
                          <button type="button" onClick={() => removeStage(stage)} title="Excluir etapa">×</button>
                        </div>
                      ) : null}
                    </div>

                    {automationOpen ? (
                      <div
                        className={styles.stageAutomationBody}
                        onClick={(event) => {
                          if (canManage && event.target === event.currentTarget) {
                            openTriggerPicker(stage.id);
                          }
                        }}
                      >
                        <div className={styles.stageTriggerList}>
                          {stageTriggers.length === 0 ? (
                            canManage ? (
                              <button
                                className={styles.stageTriggerEmpty}
                                type="button"
                                aria-label={`Adicionar o primeiro gatilho em ${stage.name}`}
                                style={{ cursor: 'pointer', font: 'inherit' }}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openTriggerPicker(stage.id);
                                }}
                              >
                                <strong>Sem gatilhos nesta etapa</strong>
                                <span>Adicione o primeiro gatilho aqui.</span>
                              </button>
                            ) : (
                              <div className={styles.stageTriggerEmpty}>
                                <strong>Sem gatilhos nesta etapa</strong>
                                <span>Adicione o primeiro gatilho aqui.</span>
                              </div>
                            )
                          ) : stageTriggers.map((item) => {
                            const meta = item.pipeline;
                            if (!meta) return null;

                            const targetStageName = stages.find((target) => target.id === meta.targetStageId)?.name;
                            const actionResourceName = meta.action === 'salesbot'
                              ? salesBots.find((bot) => bot.id === meta.resourceId)?.name
                              : meta.action === 'ai'
                                ? aiAgents.find((agent) => agent.id === meta.resourceId)?.name
                                : undefined;
                            const conditionName = meta.event === 'time'
                              ? meta.value
                              : meta.event === 'salesbot_done' || meta.event === 'salesbot_failed'
                                ? salesBots.find((bot) => bot.id === meta.value)?.name
                                : meta.event === 'ai_done'
                                  ? aiAgents.find((agent) => agent.id === meta.value)?.name
                                  : meta.event === 'tag_added'
                                    ? state.tags.find((tag) => tag.id === meta.value)?.name
                                    : meta.event === 'field_changed'
                                      ? state.customFieldDefinitions.find((field) => field.id === meta.value)?.name
                                      : undefined;
                            const actionDetail = meta.action === 'move_stage'
                              ? targetStageName
                              : actionResourceName;

                            return (
                              <article key={item.id} className={styles.stageTriggerCard}>
                                <div className={styles.stageTriggerIcon}>⚡</div>
                                <div className={styles.stageTriggerCopy}>
                                  <span>QUANDO</span>
                                  <strong>{pipelineTriggerEventLabels[meta.event]}</strong>
                                  {conditionName ? <small>{conditionName}</small> : null}
                                  <i>ENTÃO</i>
                                  <b>{pipelineActionLabel(meta.action)}</b>
                                  {actionDetail ? <small>{actionDetail}</small> : null}
                                </div>
                                {canManage ? (
                                  <div className={styles.stageTriggerActions}>
                                    <button type="button" onClick={() => openTriggerModal(stage.id, item.id)}>Editar</button>
                                    <button type="button" aria-label="Duplicar gatilho" title="Duplicar gatilho" onClick={() => openTriggerModal(stage.id,item.id,true)}>Duplicar</button>
                                    <button type="button" className={styles.stageTriggerDelete} onClick={() => removeTrigger(item.id)}>Excluir</button>
                                  </div>
                                ) : null}
                              </article>
                            );
                          })}
                        </div>

                        {canManage ? (
                          <button className={styles.addStageTrigger} type="button" onClick={() => openTriggerPicker(stage.id)}>
                            + Adicionar gatilho
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <div className={styles.leadList}>
                        {leads.length === 0 ? (
                          <div className={styles.columnEmpty}>Arraste um lead para esta etapa ou crie um novo.</div>
                        ) : (
                          leads.map((lead) => (
                            <LeadCard canMove={canManage}
                              key={lead.id}
                              lead={lead}
                              state={state}
                              assignees={assignees}
                              selected={lead.id === selectedLeadId}
                              onSelect={() => setSelectedLeadId(lead.id)}
                            />
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>}
          </>
        ) : (
          <div className={styles.crmEmptyBoard}>
            <div>
              <strong>Crie um funil para começar</strong>
              <span>Depois adicione etapas e leads reais.</span>
            </div>
          </div>
        )}
      </div>

      {triggerPickerStageId ? (
        <PipelineTriggerPicker
          stageName={stages.find((stage) => stage.id === triggerPickerStageId)?.name ?? 'Etapa'}
          search={triggerPickerSearch}
          onSearch={setTriggerPickerSearch}
          onClose={() => {
            setTriggerPickerStageId('');
            setTriggerPickerSearch('');
          }}
          onSelect={selectTriggerCatalogItem}
        />
      ) : null}

      {triggerModalStageId ? (
        <PipelineTriggerConfigPanel
          sources={[...new Set(state.leads.map(l=>l.source?.trim()||"").filter(Boolean))]}
          stageId={triggerModalStageId}
          stageName={stages.find((stage) => stage.id === triggerModalStageId)?.name ?? 'Etapa'}
          editing={Boolean(editingTriggerId)}
          triggerCatalogSelection={triggerCatalogSelection}
          triggerEvent={triggerEvent}
          triggerValue={triggerValue}
          triggerDurationAmount={triggerDurationAmount}
          triggerDurationUnit={triggerDurationUnit}
          triggerAction={triggerAction}
          triggerResourceId={triggerResourceId}
          triggerTargetStageId={triggerTargetStageId}
          triggerActionConfig={triggerActionConfig}
          stages={stages}
          salesBots={salesBots}
          aiAgents={aiAgents}
          tags={state.tags}
          fields={state.customFieldDefinitions}
          assignees={assignees}
          catalogChoices={catalogChoices}
          onEventChange={(value) => {
            setTriggerEvent(value);
            if (value !== 'time') setTriggerValue('');
          }}
          onValueChange={setTriggerValue}
          onDurationAmountChange={setTriggerDurationAmount}
          onDurationUnitChange={setTriggerDurationUnit}
          onResourceChange={setTriggerResourceId}
          onTargetStageChange={setTriggerTargetStageId}
          onConfigChange={setTriggerConfig}
          onSubmit={handleAddTrigger}
          onCancel={closeTriggerModal}
          onDelete={() => {
            if (editingTriggerId) removeTrigger(editingTriggerId);
            else closeTriggerModal();
          }}
          onEditSalesBot={() => navigate('/interno/salesbot')}
          onCreateSalesBot={() => navigate('/interno/salesbot')}
        />
      ) : null}

      {pipelineModalOpen&&<NewPipelineDialog setNewFunnelOpen={setPipelineModalOpen} handleCreatePipeline={handleCreatePipeline}/>}
      {leadModalOpen&&<NewLeadDialog stages={stages} setNewLeadOpen={setLeadModalOpen} handleCreateLead={handleCreateLead} newLeadError={feedback}/>}
      {selectedLead && (
        <LeadDetailsPanel
          lead={selectedLead}
          state={state}
          service={service}
          assignees={assignees}
          onClose={() => setSelectedLeadId(undefined)}
          onChanged={(message) => refresh(message)}
          onError={setFeedback}
          canManage={canManage}
          catalogRepository={catalogRepository}
          inboxService={inboxService}
          onOpenInbox={() => navigate(`/interno/inbox?lead=${encodeURIComponent(selectedLead.id)}`)}
        />
      )}
    </section>
  );
}

function LeadCard({ lead, state, assignees, selected, onSelect, canMove }: {
  canMove: boolean;
  lead: Lead;
  state: CrmState;
  assignees: AssigneeOption[];
  selected: boolean;
  onSelect: () => void;
}) {
  const tags = state.tags.filter((tag) => lead.tagIds.includes(tag.id));
  const assignee = assignees.find((item) => item.id === lead.assigneeId);
  return (
    <button
      type="button"
      draggable={canMove}
      className={selected ? `${styles.leadCard} ${styles.leadCardSelected}` : styles.leadCard}
      onDragStart={(event) => { if (canMove) event.dataTransfer.setData('text/harpia-lead', lead.id); else event.preventDefault(); }}
      onClick={onSelect}
    >
      <div className={styles.leadCardTop}>
        <span className={styles.leadAvatar}>{lead.name.trim().charAt(0).toUpperCase() || 'L'}</span>
        <div className={styles.leadIdentity}>
          <strong>{lead.name}</strong>
          <span className={styles.leadContext}>{lead.interest?.label || lead.source || 'Sem contexto informado'}</span>
        </div>
      </div>
      <div className={styles.leadMeta}>
        <span>{lead.source || 'Origem não informada'}</span>
        {assignee && <small>{assignee.name}</small>}
      </div>
      {tags.length > 0 && <div className={styles.tagRow}>{tags.map((tag) => <em key={tag.id}>{tag.name}</em>)}</div>}
    </button>
  );
}

function LeadDetailsPanel({
  lead,
  state,
  service,
  assignees,
  onClose,
  onChanged,
  onError,
  canManage,
  catalogRepository,
  inboxService,
  onOpenInbox,
}: {
  lead: Lead;
  state: CrmState;
  service: CrmService;
  assignees: AssigneeOption[];
  onClose: () => void;
  onChanged: (message: string) => void;
  onError: (message: string) => void;
  canManage: boolean;
  catalogRepository?: CatalogRepository;
  inboxService?: InboxService;
  onOpenInbox: () => void;
}) {
  const history = service.getLeadHistory(lead.id);
  const tasks = service.getLeadTasks(lead.id);
  const availableTags = state.tags.filter((tag) => !lead.tagIds.includes(tag.id));
  const inboxSnapshot = inboxService?.snapshot();
  const inboxConversation = inboxSnapshot?.conversations.find((conversation) => conversation.leadId === lead.id);
  const inboxMessages = inboxConversation && inboxService
    ? inboxService.getMessages(inboxConversation.id).slice(-8)
    : [];

  const safeRun = async (action: () => void, message: string) => {
    try {
      action();
      await service.waitForPersistence();
      onChanged(message);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível concluir a ação.');
    }
  };

  const submitLeadEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const interestType = String(form.get('interestType') ?? '') as InterestType | '';
    const interestLabel = String(form.get('interestLabel') ?? '').trim();
    const interestReferenceId = String(form.get('interestReferenceId') ?? '').trim();

    safeRun(() => service.updateLead(lead.id, {
      name: String(form.get('name') ?? ''),
      email: String(form.get('email') ?? ''),
      whatsapp: form.get('whatsapp') === (lead.whatsapp ?? '') ? lead.whatsapp : manualContactPhone(String(form.get('whatsapp') ?? '')) ?? '',
      source: String(form.get('source') ?? ''),
      sourcePage: String(form.get('sourcePage') ?? ''),
      sourceAction: String(form.get('sourceAction') ?? ''),
      notes: String(form.get('notes') ?? ''),
      interest: interestType
        ? { type: interestType, label: interestLabel || undefined, referenceId: interestReferenceId || undefined }
        : undefined,
    }), 'Dados e observações do lead atualizados.');
  };

  const submitTag = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const tag = service.createTag(String(form.get('tagName') ?? ''));
      service.addTagToLead(lead.id, tag.id);
      event.currentTarget.reset();
      onChanged('Tag adicionada ao lead.');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível adicionar a tag.');
    }
  };

  const submitTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      service.createTask({
        leadId: lead.id,
        title: String(form.get('taskTitle') ?? ''),
        dueAt: String(form.get('dueAt') ?? '') || undefined,
        assigneeId: String(form.get('taskAssigneeId') ?? '') || undefined,
        notes: String(form.get('taskNotes') ?? '') || undefined,
      });
      event.currentTarget.reset();
      onChanged('Próxima ação criada.');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível criar a tarefa.');
    }
  };

  const submitCustomField = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const type = String(form.get('fieldType') ?? 'text') as CustomFieldType;
    const options = String(form.get('fieldOptions') ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    try {
      service.createCustomField({
        name: String(form.get('fieldName') ?? ''),
        type,
        options: type === 'select' || type === 'multiselect' ? options : undefined,
      });
      await service.waitForPersistence();
      element.reset();
      onChanged('Campo personalizado criado.');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível criar o campo.');
    }
  };

  return (
    <aside className={styles.drawer} aria-label={`Detalhes de ${lead.name}`}>
      <div className={styles.drawerHeader}>
        <div><span>Lead 360º</span><h2>{lead.name}</h2></div>
        <button type="button" onClick={onClose} aria-label="Fechar detalhes">×</button>
      </div>

      <div className={styles.inboxDrawerSection}>
        <div className={styles.inboxDrawerHeading}>
          <div>
            <span>INBOX</span>
            <h3>Conversa do lead</h3>
          </div>
          <button type="button" onClick={onOpenInbox}>Abrir no Inbox</button>
        </div>
        <div className={styles.inboxDrawerMessages}>
          {inboxConversation ? (
            inboxMessages.length > 0 ? (
              inboxMessages.map((message) => (
                <div
                  key={message.id}
                  className={message.direction === 'outbound' ? styles.inboxDrawerMessageOut : styles.inboxDrawerMessageIn}
                >
                  <p>{message.text || (message.attachment?.name ? `Arquivo: ${message.attachment.name}` : message.type)}</p>
                  <small>{formatRuntimeDateTime(message.createdAt)}</small>
                </div>
              ))
            ) : (
              <div className={styles.inboxDrawerEmpty}>Conversa aberta, ainda sem mensagens.</div>
            )
          ) : (
            <div className={styles.inboxDrawerEmpty}>Este lead ainda não tem conversa vinculada na Inbox.</div>
          )}
        </div>
      </div>

      <div className={styles.detailSection}>
        <h3>Contato, contexto e observações</h3>
        <form className={styles.taskForm} onSubmit={submitLeadEdit}>
          <input name="name" required defaultValue={lead.name} placeholder="Nome" />
          <input name="email" type="email" defaultValue={lead.email ?? ''} placeholder="E-mail" />
          <input name="whatsapp" defaultValue={lead.whatsapp ?? ''} placeholder="WhatsApp" />
          <input name="source" defaultValue={lead.source ?? ''} placeholder="Origem" />
          <input name="sourcePage" defaultValue={lead.sourcePage ?? ''} placeholder="Página de origem" />
          <input name="sourceAction" defaultValue={lead.sourceAction ?? ''} placeholder="Ação de origem" />
          <select name="interestType" defaultValue={lead.interest?.type ?? ''}>
            <option value="">Sem tipo de interesse</option>
            {interestTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <input name="interestLabel" defaultValue={lead.interest?.label ?? ''} placeholder="Interesse" />
          <input name="interestReferenceId" defaultValue={lead.interest?.referenceId ?? ''} placeholder="ID/referência" />
          <textarea
            name="notes"
            rows={4}
            defaultValue={lead.notes ?? ''}
            placeholder="Observações internas"
            style={{ gridColumn: '1 / -1', resize: 'vertical', border: '1px solid #cbc5ba', borderRadius: 10, padding: '10px 12px' }}
          />
          <button type="submit">Salvar ficha do lead</button>
        </form>
      </div>

      <div className={styles.detailSection}>
        <h3>Responsável</h3>
        <select
          value={lead.assigneeId ?? ''}
          onChange={(event) => safeRun(() => service.assignLead(lead.id, event.target.value || undefined), 'Responsável atualizado.')}
        >
          <option value="">Sem responsável</option>
          {assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
        </select>
        {assignees.length === 0 && <small>Aguardando usuários internos da Frente01.</small>}
      </div>

      <div className={styles.detailSection}>
        <h3>Tags</h3>
        <div className={styles.tagManager}>
          {lead.tagIds.map((tagId) => {
            const tag = state.tags.find((item) => item.id === tagId);
            if (!tag) return null;
            return <button key={tag.id} type="button" title="Remover tag" onClick={() => safeRun(() => service.removeTagFromLead(lead.id, tag.id), 'Tag removida.')}>{tag.name} ×</button>;
          })}
          {availableTags.length > 0 && (
            <select value="" onChange={(event) => event.target.value && safeRun(() => service.addTagToLead(lead.id, event.target.value), 'Tag adicionada.')}>
              <option value="">Adicionar existente…</option>
              {availableTags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
            </select>
          )}
        </div>
        <form className={styles.compactForm} onSubmit={submitTag}>
          <input name="tagName" required placeholder="Nova tag" />
          <button type="submit">Adicionar</button>
        </form>
      </div>

      {catalogRepository && (
        <LeadProductsPanel
          leadId={lead.id}
          catalogRepository={catalogRepository}
          canManage={canManage}
          onChanged={onChanged}
          onError={onError}
          waitForCrmPersistence={() => service.waitForPersistence()}
        />
      )}

      <div className={styles.detailSection}>
        <h3>Campos personalizados</h3>
        <form className={styles.taskForm} onSubmit={submitCustomField}>
          <input name="fieldName" required placeholder="Nome do campo" />
          <select name="fieldType" defaultValue="text">
            {customFieldTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <input name="fieldOptions" placeholder="Opções separadas por vírgula (se aplicável)" style={{ gridColumn: '1 / -1' }} />
          <button type="submit">Criar campo</button>
        </form>
        {state.customFieldDefinitions.length === 0 ? (
          <small>Nenhum campo personalizado configurado.</small>
        ) : (
          state.customFieldDefinitions.filter((field) => field.active).map((field) => (
            <CustomFieldEditor
              key={field.id}
              field={field}
              value={lead.customFields[field.id]}
              onChange={(value) => safeRun(() => service.setCustomFieldValue(lead.id, field.id, value), 'Campo personalizado atualizado.')}
            />
          ))
        )}
      </div>

      <div className={styles.detailSection}>
        <h3>Próximas ações</h3>
        <form className={styles.taskForm} onSubmit={submitTask}>
          <input name="taskTitle" required placeholder="Nova tarefa" />
          <input name="dueAt" type="datetime-local" />
          <select name="taskAssigneeId" defaultValue="">
            <option value="">Sem responsável</option>
            {assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
          </select>
          <input name="taskNotes" placeholder="Observação da tarefa" />
          <button type="submit">Criar</button>
        </form>
        {tasks.length === 0 ? (
          <small>Nenhuma próxima ação cadastrada.</small>
        ) : (
          <ul className={styles.taskList}>
            {tasks.map((task) => (
              <li key={task.id}>
                <div>
                  <strong>{task.title}</strong>
                  <span>{task.dueAt ? formatRuntimeDateTime(task.dueAt) : 'Sem prazo'}</span>
                  {task.notes && <span>{task.notes}</span>}
                </div>
                <select value={task.status} onChange={(event) => safeRun(() => service.updateTaskStatus(task.id, event.target.value as typeof task.status), 'Tarefa atualizada.')}>
                  <option value="pending">Pendente</option>
                  <option value="done">Concluída</option>
                  <option value="cancelled">Cancelada</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.detailSection}>
        <h3>Histórico</h3>
        {history.length === 0 ? (
          <small>{emptyMessage}</small>
        ) : (
          <ol className={styles.historyList}>
            {history.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.description}</strong>
                <span>{formatRuntimeDateTime(entry.createdAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}

function CustomFieldEditor({ field, value, onChange }: {
  field: CustomFieldDefinition;
  value: Lead['customFields'][string];
  onChange: (value: Lead['customFields'][string]) => void;
}) {
  if (field.type === 'boolean') {
    return <label className={styles.fieldEditor}><span>{field.name}</span><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} /></label>;
  }
  if (field.type === 'select') {
    return (
      <label className={styles.fieldEditor}>
        <span>{field.name}</span>
        <select value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.target.value || null)}>
          <option value="">Não informado</option>
          {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
    );
  }
  if (field.type === 'multiselect') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className={styles.detailSection} style={{ padding: 0, border: 0 }}>
        <legend style={{ fontSize: 12, marginBottom: 6 }}>{field.name}</legend>
        <div className={styles.tagManager}>
          {(field.options ?? []).map((option) => (
            <label key={option} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={(event) => onChange(event.target.checked ? [...selected, option] : selected.filter((item) => item !== option))}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <label className={styles.fieldEditor}>
      <span>{field.name}</span>
      <input
        type={field.type === 'number' || field.type === 'currency'
          ? 'number'
          : field.type === 'date'
            ? 'date'
            : field.type === 'datetime'
              ? 'datetime-local'
              : 'text'}
        step={field.type === 'currency' ? '0.01' : undefined}
        value={typeof value === 'string' || typeof value === 'number' ? value : ''}
        onChange={(event) => {
          if (field.type === 'number' || field.type === 'currency') {
            onChange(event.target.value === '' ? null : Number(event.target.value));
            return;
          }
          onChange(event.target.value || null);
        }}
      />
    </label>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className={styles.emptyState}><span>◌</span><h2>{title}</h2><p>{description}</p></div>;
}

export function isCrmIntegrityError(error: unknown): error is CrmIntegrityError {
  return error instanceof CrmIntegrityError;
}
