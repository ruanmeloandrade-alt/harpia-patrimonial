import { DictationButton } from './DictationButton';
import { WhatsAppGroups, ReactionBar, useReactions } from './WhatsAppHistory';
import { CreateGroup } from './CreateGroup';
import { OriginPicker } from './OriginPicker';
import {EmojiPicker,MediaAttachment} from './InboxMedia';
import { ListChecks, Plus, Smile, Trash2, Star, Search, X, UserRound } from 'lucide-react';
import {AppLink} from '../../core/router/router';
import {useInboxLists} from './useInboxLists';
import '../agenda/agenda.css';
import { conversationIndex, conversationIndicator, recordingExtension, chooseRecordingMime, assertInboxAudio } from './conversationTools';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  UnavailableInboxAutomationPort,
} from '../crm/contracts';
import type {
  ConversationAutomationStatus,
  InboxAutomationPort,
} from '../crm/contracts';
import type { CustomFieldDefinition, CustomFieldType, CustomFieldValue } from '../crm/domain';
import { CrmService } from '../crm/service';
import type { AssigneeOption } from '../crm/CrmWorkspace';
import { BrowserInboxRepository } from './repository';
import { InboxService } from './service';
import { uploadInboxMedia } from './mediaStorage';
import type { InboxConversation, InboxState, MessageType } from './domain';
import { formatRuntimeDateTime, formatRuntimeTime } from '../settings/runtime-preferences';
import styles from './inbox.module.css';

export interface AutomationOption {
  id: string;
  name: string;
}

export interface InboxWorkspaceProps {
  canManageInbox?:boolean;
  crmService: CrmService;
  inboxService?: InboxService;
  automationPort?: InboxAutomationPort;
  assignees?: AssigneeOption[];
  salesBots?: AutomationOption[];
  aiAgents?: AutomationOption[];
}

const botSelectionMemory = new Map<string, string>();
const selectedConversationStorageKey = 'harpia:inbox:selected-conversation';

export function InboxWorkspace({
  canManageInbox=false,
  crmService,
  inboxService: injectedInboxService,
  automationPort: injectedAutomationPort,
  assignees = [],
  salesBots = [],
}: InboxWorkspaceProps) {
  const inboxService = useMemo(
    () => injectedInboxService ?? new InboxService(new BrowserInboxRepository()),
    [injectedInboxService],
  );
  const automationPort = useMemo(
    () => injectedAutomationPort ?? new UnavailableInboxAutomationPort(),
    [injectedAutomationPort],
  );

  const [inboxState, setInboxState] = useState<InboxState>(() => inboxService.snapshot());
  const [crmState, setCrmState] = useState(() => crmService.snapshot());
  const requestedLeadId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('lead') || undefined
    : undefined;
  const [selectedConversationId, setSelectedConversationId] = useState<string | undefined>(() => {
    const snapshot = inboxService.snapshot();
    const requested = snapshot.conversations.find((conversation) => conversation.leadId === requestedLeadId)?.id;
    const remembered = typeof window !== 'undefined'
      ? window.sessionStorage.getItem(selectedConversationStorageKey) || undefined
      : undefined;
    const rememberedExists = remembered && snapshot.conversations.some((conversation) => conversation.id === remembered);
    return requestedLeadId ? requested : (rememberedExists ? remembered : undefined) ?? snapshot.conversations[0]?.id;
  });
  const [selectedBotByConversation, setSelectedBotByConversation] = useState<Record<string, string>>(
    () => Object.fromEntries(botSelectionMemory),
  );
  const [feedback, setFeedback] = useState('');
  const [mediaBusy, setMediaBusy] = useState(false);
  const [textBusy, setTextBusy] = useState(false);
  const [emojiOpen,setEmojiOpen]=useState(false);
  const draftRef=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>setEmojiOpen(false),[selectedConversationId]);
  useEffect(()=>{
    if(!emojiOpen)return;
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setEmojiOpen(false)};
    document.addEventListener('keydown',close);
    return ()=>document.removeEventListener('keydown',close);
  },[emojiOpen]);
  const [recording, setRecording] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const activeThread = useRef<string | undefined>(undefined);
  useEffect(()=>{ activeThread.current=selectedConversationId; return ()=>{activeThread.current=undefined;}; },[selectedConversationId]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const [conversationQuery, setConversationQuery] = useState('');
  const [groupsOpen,setGroupsOpen] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [finding,find]=useState(false);
  const [needle,search]=useState('');
  const [match,locate]=useState(0);
  const scope=useRef<HTMLDivElement>(null);
  useEffect(()=>{setProfileVisible(false);find(false);search('');locate(0)},[selectedConversationId]);
  useEffect(()=>{
    if(!profileVisible)return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setProfileVisible(false)};
    document.addEventListener('keydown',key);
    return ()=>document.removeEventListener('keydown',key);
  },[profileVisible]);
  const [automationPicker, setAutomationPicker] = useState<'salesbot' | null>(null);
  const [automationStatus, setAutomationStatus] = useState<ConversationAutomationStatus>({
    salesBot: 'unavailable',
    aiAgent: 'unavailable',
  });

  const refresh = () => {
    setInboxState(inboxService.snapshot());
    setCrmState(crmService.snapshot());
  };

  const selectedConversation = inboxState.conversations.find(
    (conversation) => conversation.id === selectedConversationId,
  );
  const selectedLead = crmState.leads.find((lead) => lead.id === selectedConversation?.leadId);
  const index = useMemo(() => conversationIndex(inboxState.conversations, inboxState.messages), [inboxState]);
  const messages = selectedConversation ? index.byThread.get(selectedConversation.id) ?? [] : [];
  const leadsById = useMemo(() => new Map(crmState.leads.map(lead => [lead.id, lead])), [crmState.leads]);
  const selectedBotId = selectedConversationId
    ? selectedBotByConversation[selectedConversationId] ?? ''
    : '';
  const automationLabel = automationStatus.salesBot === 'running'
    ? 'SalesBot ativo'
    : automationStatus.salesBot === 'paused'
        ? 'Automação pausada'
        : '';

  const setSelectedBotId = (id: string) => {
    if (!selectedConversationId) return;
    if (id) botSelectionMemory.set(selectedConversationId, id);
    else botSelectionMemory.delete(selectedConversationId);
    setSelectedBotByConversation((current) => ({ ...current, [selectedConversationId]: id }));
  };


  useEffect(() => {
    const snapshot = inboxService.snapshot();
    setInboxState(snapshot);
    setSelectedConversationId((current) => {
      if (requestedLeadId) return snapshot.conversations.find(c => c.leadId === requestedLeadId)?.id;
      if (current && snapshot.conversations.some((conversation) => conversation.id === current)) {
        return current;
      }
      const remembered = typeof window !== 'undefined'
        ? window.sessionStorage.getItem(selectedConversationStorageKey) || undefined
        : undefined;
      if (remembered && snapshot.conversations.some((conversation) => conversation.id === remembered)) {
        return remembered;
      }
      return snapshot.conversations[0]?.id;
    });
  }, [inboxService, requestedLeadId]);

  useEffect(() => {
    setCrmState(crmService.snapshot());
  }, [crmService]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end', behavior: 'auto' });
  }, [selectedConversationId, messages.length]);

  useEffect(() => () => {
    if (recorderRef.current) recorderRef.current.onstop = null;
    if (recordingTimerRef.current !== null) window.clearInterval(recordingTimerRef.current);
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!selectedConversation) {
      setAutomationStatus({ salesBot: 'unavailable', aiAgent: 'unavailable' });
      return;
    }

    let active = true;
    automationPort
      .getStatus({
        leadId: selectedConversation.leadId,
        conversationId: selectedConversation.id,
        botId: selectedBotId || undefined,
      })
      .then((status) => {
        if (active) setAutomationStatus(status);
      })
      .catch(() => {
        if (active) setAutomationStatus({ salesBot: 'unavailable', aiAgent: 'unavailable' });
      });

    return () => {
      active = false;
    };
  }, [automationPort, selectedBotId, selectedConversation]);

  const selectConversation = (conversationId: string) => {
    if (recorderRef.current) { setFeedback('Termine a gravação antes de trocar de conversa.'); return; }
    setSelectedConversationId(conversationId);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(selectedConversationStorageKey, conversationId);
      if (new URLSearchParams(window.location.search).has('lead')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  };

  const openInternalSession = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const leadId = String(form.get('leadId') ?? '');
    if (!leadId) return;
    try {
      const conversation = inboxService.createConversation(leadId);
      selectConversation(conversation.id);
      refresh();
      setFeedback('Sessão interna aberta. Canal externo continua não conectado.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível abrir a sessão.');
    }
  };

  const refreshAutomationStatus = async () => {
    if (!selectedConversation) return;
    const status = await automationPort.getStatus({
      leadId: selectedConversation.leadId,
      conversationId: selectedConversation.id,
      botId: selectedBotId || undefined,
    });
    setAutomationStatus(status);
  };

  const startSalesBot = async (botId = selectedBotId) => {
    if (!selectedConversation) return;
    if (!botId) {
      setFeedback('Selecione um SalesBot ativo antes de iniciar.');
      return;
    }
    try {
      await automationPort.startSalesBot({
        leadId: selectedConversation.leadId,
        conversationId: selectedConversation.id,
        botId,
      });
      await refreshAutomationStatus();
      setFeedback('O servidor confirmou o início do Salesbot.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível iniciar o SalesBot.');
    }
  };

  const pauseSalesBot = async () => {
    if (!selectedConversation) return;
    try {
      await automationPort.pauseSalesBot({
        leadId: selectedConversation.leadId,
        conversationId: selectedConversation.id,
      });
      await refreshAutomationStatus();
      setFeedback('SalesBot pausado.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível pausar o SalesBot.');
    }
  };

  const openWhatsAppWeb = () => {
    if (!selectedLead?.whatsapp) {
      setFeedback('Este lead não tem número de WhatsApp cadastrado.');
      return;
    }
    const phone = selectedLead.whatsapp.replace(/\D/g, '');
    if (!phone) {
      setFeedback('O número de WhatsApp deste lead é inválido.');
      return;
    }
    window.open(`https://web.whatsapp.com/send?phone=${encodeURIComponent(phone)}`, '_blank', 'noopener,noreferrer');
  };

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('Mensagem copiada.');
    } catch {
      setFeedback('Não foi possível copiar a mensagem.');
    }
  };

  const submitText = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManageInbox || !selectedConversation || textBusy || dictating || recording || requestingMic || mediaBusy) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const text = String(form.get('message') ?? '').trim();
    if (!text) {
      setFeedback('Digite uma mensagem.');
      return;
    }

    setTextBusy(true);
    setFeedback('Enviando mensagem...');
    try {
      await inboxService.sendMessage({
        conversationId: selectedConversation.id,
        type: 'text',
        text,
      });
      formElement.reset();
      refresh();
      setFeedback('Mensagem enviada pelo WhatsApp.');
    } catch (error) {
      refresh();
      setFeedback(error instanceof Error ? error.message : 'Nenhuma mensagem foi enviada.');
    } finally {
      setTextBusy(false);
    }
  };
  const sendMediaFile = async (
    file: File,
    forcedType?: Exclude<MessageType, 'text' | 'form' | 'internal_note'>,
  ) => {
    if (!canManageInbox || !selectedConversation || dictating || textBusy || mediaBusy) return;
    const type = forcedType ?? mediaTypeFromMime(file.type);
    if (!type) throw new Error('Formato de arquivo não suportado pela Inbox.');

    setMediaBusy(true);
    setFeedback(`Enviando ${messageTypeLabel(type).toLowerCase()}...`);
    try {
      const uploaded = await uploadInboxMedia(file);
      await inboxService.sendMessage({
        conversationId: selectedConversation.id,
        type,
        attachment: {
          name: uploaded.name,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          url: uploaded.url,
          storageBucket: uploaded.storageBucket,
          storagePath: uploaded.storagePath,
        },
      });
      refresh();
      setFeedback(`${messageTypeLabel(type)} enviado pelo WhatsApp.`);
    } catch (error) {
      refresh();
      setFeedback(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo.');
      throw error;
    } finally {
      setMediaBusy(false);
    }
  };

  const submitMedia = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !selectedConversation) return;

    try {
      await sendMediaFile(file);
    } catch {
      // O feedback já foi exibido por sendMediaFile.
    } finally {
      input.value = '';
    }
  };

  const stopRecordingTimer = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const discardRecording=()=>{
    const recorder=recorderRef.current;
    if(!recorder)return;
    recorder.onstop=null;recorder.onerror=null;recorder.ondataavailable=null;
    stopRecordingTimer();
    if(recorder.state!=='inactive')recorder.stop();
    recordingStreamRef.current?.getTracks().forEach(track=>track.stop());
    recordingStreamRef.current=null;recorderRef.current=null;
    recordingChunksRef.current=[];
    setRecording(false);setRecordingSeconds(0);setFeedback('Gravação descartada.');
  };

  const startRecording = async () => {
    if (!selectedConversation || mediaBusy || textBusy || requestingMic || dictating || !canManageInbox) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setFeedback('Este navegador não permite gravar áudio pela Inbox.');
      return;
    }

    try {
      setRequestingMic(true);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (activeThread.current !== selectedConversation.id || recorderRef.current) { stream.getTracks().forEach(t=>t.stop()); return; }

      recordingStreamRef.current = stream;
      const mimeType = chooseRecordingMime(candidate => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recordingChunksRef.current = [];
      setRecordingSeconds(0);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordingChunksRef.current.push(event.data);
      };

      recorder.onerror = () => {
        recorder.onstop=null;recorder.ondataavailable=null;
        stopRecordingTimer();
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        recordingStreamRef.current = null;
        recordingChunksRef.current = [];
        setRecording(false);
        setFeedback('Não foi possível gravar o áudio.');
      };

      recorder.onstop = async () => {
        stopRecordingTimer();
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        recordingStreamRef.current = null;
        setRecording(false);

        const chunks = recordingChunksRef.current;
        recordingChunksRef.current = [];
        if (activeThread.current !== selectedConversation.id) return;
        if (chunks.length === 0) {
          setFeedback('Nenhum áudio foi gravado.');
          return;
        }

        const type = recorder.mimeType || chunks[0]?.type || 'audio/webm';
        const blob = new Blob(chunks, { type });
        try { assertInboxAudio(blob.size,type); } catch(error) { setFeedback(error instanceof Error ? error.message : 'Gravação inválida.'); return; }
        const extension = recordingExtension(type);
        const file = new File([blob], `audio-${Date.now()}.${extension}`, { type });

        try {
          await sendMediaFile(file, 'audio');
        } catch {
          // O feedback já foi exibido por sendMediaFile.
        }
      };

      recorder.start(250);
      setRecording(true);
      setFeedback('Gravando áudio...');
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((seconds) => seconds + 1);
      }, 1000);
    } catch (error) {
      stopRecordingTimer();
      recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      recorderRef.current = null;
      setRecording(false);
      setFeedback(error instanceof Error ? error.message : 'Permissão de microfone não concedida.');
    } finally { setRequestingMic(false); }
  };

  const toggleRecording = () => {
    if (recording) {
      stopRecording();
      return;
    }
    void startRecording();
  };




  const updateStage = (stageId: string) => {
    if (!selectedLead || !stageId) return;
    try {
      crmService.moveLead(selectedLead.id, stageId);
      refresh();
      setFeedback('Etapa atualizada pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível alterar a etapa.');
    }
  };

  const updateAssignee = (assigneeId: string) => {
    if (!selectedLead) return;
    try {
      crmService.assignLead(selectedLead.id, assigneeId || undefined);
      refresh();
      setFeedback('Responsável atualizado pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível alterar o responsável.');
    }
  };

  const updateCustomField = async (fieldId: string, value: CustomFieldValue) => {
    if (!selectedLead) return;
    try {
      crmService.setCustomFieldValue(selectedLead.id, fieldId, value);
      await crmService.waitForPersistence();
      refresh();
      setFeedback('Campo personalizado atualizado pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Falha ao atualizar campo.');
    }
  };

  const addTag = (tagId: string) => {
    if (!selectedLead || !tagId) return;
    try {
      crmService.addTagToLead(selectedLead.id, tagId);
      refresh();
      setFeedback('Tag adicionada pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível adicionar a tag.');
    }
  };

  const removeTag = (tagId: string) => {
    if (!selectedLead) return;
    try {
      crmService.removeTagFromLead(selectedLead.id, tagId);
      refresh();
      setFeedback('Tag removida pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível remover a tag.');
    }
  };

  const createAndApplyTag = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLead) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get('tagName') ?? '').trim();
    if (!name) return;

    try {
      const tag = crmService.createTag(name);
      crmService.addTagToLead(selectedLead.id, tag.id);
      formElement.reset();
      refresh();
      setFeedback('Tag criada e aplicada ao cliente.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar a tag.');
    }
  };

  const createCustomFieldDefinition = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const name = String(form.get('name') ?? '').trim();
    const type = String(form.get('type') ?? 'text') as CustomFieldType;
    const optionsText = String(form.get('options') ?? '');
    const options = type === 'select' || type === 'multiselect'
      ? optionsText.split(',').map((item) => item.trim()).filter(Boolean)
      : undefined;

    try {
      crmService.createCustomField({ name, type, options });
      await crmService.waitForPersistence();
      element.reset();
      refresh();
      setFeedback('Campo personalizado criado e disponível no perfil do lead.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar o campo personalizado.');
    }
  };

  const createTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLead) return;
    const form = new FormData(event.currentTarget);
    try {
      crmService.createTask({
        leadId: selectedLead.id,
        title: String(form.get('title') ?? ''),
        dueAt: String(form.get('dueAt') ?? '') || undefined,
      });
      event.currentTarget.reset();
      refresh();
      setFeedback('Próxima ação criada pela Inbox.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível criar a tarefa.');
    }
  };

  const activePipelines = crmState.pipelines.filter((pipeline) => pipeline.active);
  const availableTags = selectedLead
    ? crmState.tags.filter((tag) => !selectedLead.tagIds.includes(tag.id))
    : [];
  const leadTasks = selectedLead ? crmService.getLeadTasks(selectedLead.id) : [];
  const lists=useInboxLists(index);
  const hits=finding&&needle.trim()?messages.filter(m=>m.text?.toLocaleLowerCase('pt-BR').includes(needle.trim().toLocaleLowerCase('pt-BR'))):[];
  const hit=hits[match%hits.length]?.id;
  useEffect(()=>{if(hit)scope.current?.querySelector('[data-found="true"]')?.scrollIntoView({block:'center'})},[hit]);
  const [menuOpen,setMenuOpen]=useState(false),[bulk,setBulk]=useState(false),[checked,setChecked]=useState<string[]>([]);
  const [newTag,setNewTag]=useState('');
  const {busy,tab}=lists;
  const normalizedConversationQuery = conversationQuery.trim().toLowerCase();
  const filteredConversations = index.ordered.filter((conversation) => {
    if(!lists.info(conversation).visible)return false;
    if (!normalizedConversationQuery) return true;
    const lead = leadsById.get(conversation.leadId);
    const searchable = [lead?.name, lead?.whatsapp, lead?.email, conversation.channel,...lists.info(conversation).labels,...(index.byThread.get(conversation.id)||[]).map(m=>m.text)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return searchable.includes(normalizedConversationQuery);
  });

  const visibleIds=filteredConversations.map(c=>c.id);
  const selected=checked.filter(id=>visibleIds.includes(id));
  const activeTags=selectedConversation?lists.info(selectedConversation).labels:[];
  async function applyOne(chat:InboxConversation){
    if(!canManageInbox||busy)return;
    if(await lists.change([chat.id],undefined,!lists.info(chat).closed)){
      setSelectedConversationId(id=>id===chat.id?undefined:id);setChecked([]);
      window.sessionStorage.removeItem(selectedConversationStorageKey);
    }
  }
  async function applyStatus(){
   if(!canManageInbox||!selected.length)return;
   if(await lists.change(selected)){setChecked([]);setBulk(false);if(selectedConversationId&&selected.includes(selectedConversationId))setSelectedConversationId(undefined)}
  }
  async function setLabels(labels:string[]){
   if(!canManageInbox||!selectedConversationId||busy)return;
   if(await lists.change([selectedConversationId],labels))setNewTag('')
  }
  const reactions = useReactions('conversation_id', !groupsOpen && selectedConversation?.channel==='whatsapp' ? selectedConversation.id : undefined);
  if (groupsOpen && canManageInbox) return <WhatsAppGroups onBack={()=>setGroupsOpen(false)}/>;
  return (
    <section className={profileVisible ? styles.workspace : `${styles.workspace} ${styles.profileHidden}`} aria-label="Inbox Hárpia">
      {feedback && (
        <div className={styles.feedback} role="status">
          {feedback}
          <button type="button" onClick={() => setFeedback('')} aria-label="Fechar aviso">×</button>
        </div>
      )}

      <aside className={styles.conversationList} aria-label="Lista de conversas">
        <header>
          <div>
            <span className={styles.kicker}>INBOX</span>
            <h1>Conversas</h1>
          </div>
          <div className="hp-agenda">          <div className="relative flex gap-1">
            {canManageInbox && <button type="button" aria-label="Ações em massa" title="Ações em massa" aria-pressed={bulk} disabled={busy} className="grid size-8 place-items-center rounded-full hover:bg-muted" onClick={()=>{setMenuOpen(false);setBulk(!bulk);setChecked([])}}><ListChecks size={17}/></button>}
            <button
              type="button"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors"
              aria-label="Ações do inbox"
              style={{ color: "var(--chat-text-muted)" }}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <Plus className="w-4 h-4" />
            </button>
</div></div>
        </header>

<div className="hp-agenda">        {canManageInbox && bulk && <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          {bulk && <>
            <button type="button" disabled={busy || !visibleIds.length} className="underline" onClick={() => setChecked(selected.length === visibleIds.length ? [] : visibleIds)}>
              {visibleIds.length && selected.length === visibleIds.length ? "Desmarcar todas" : "Selecionar exibidas"}
            </button>
            <button type="button" disabled={busy || !selected.length} className="rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50" onClick={applyStatus}>
              {busy ? "Atualizando…" : tab === "Fechados" ? "Reabrir selecionadas" : "Fechar selecionadas"} ({selected.length})
            </button>
          </>}
        </div>}</div>
        {lists.error&&<div role="alert">{lists.error}<button type="button" onClick={lists.retry}>Atualizar</button></div>}
        {menuOpen&&<section className={styles.hpMenu}>
         {canManageInbox&&selectedConversation&&<div>
          <strong>Etiquetas do chat</strong>
          <div className={styles.hpBar}>{lists.labels.map(name=><button key={name} disabled={busy} aria-pressed={activeTags.includes(name)}
            onClick={()=>void setLabels(activeTags.includes(name)?activeTags.filter(t=>t!==name):[...activeTags,name])}>{name}</button>)}</div>
          <form onSubmit={e=>{e.preventDefault();if(newTag.trim()&&!activeTags.includes(newTag.trim()))void setLabels([...activeTags,newTag.trim()])}}>
           <input placeholder="Nova etiqueta" maxLength={40} value={newTag} onChange={e=>setNewTag(e.target.value)}/><button type="submit" disabled={!newTag.trim()||busy||activeTags.length>=40}>Adicionar</button>
          </form>
         </div>}
         <AppLink href="/interno/clientes">Clientes</AppLink>
        </section>}
        <div className={styles.hpBar}>
         {['Todos','Não lidas','Favoritas','Abertos','Aguardando','Etiquetas','Fechados'].map(t=><button key={t} type="button" aria-pressed={t===tab} onClick={()=>{lists.setTab(t);setChecked([])}}>{t}</button>)}
         {canManageInbox && <button type="button" disabled={busy||recording||dictating||requestingMic||mediaBusy||textBusy} aria-pressed={false}
           onClick={()=>{setGroupsOpen(true);setFeedback('');setMenuOpen(false);setChecked([])}}>Grupos</button>}
         {!!lists.labels.length&&<select value={lists.tag} aria-label="Etiquetas" onChange={e=>{lists.setTag(e.target.value);setChecked([])}}><option value="">Todas as etiquetas</option>{lists.labels.map(t=><option key={t}>{t}</option>)}</select>}
        </div>
        <div className={styles.conversationSearch}>
          <input
            value={conversationQuery}
            onChange={(event) => setConversationQuery(event.target.value)}
            placeholder="Buscar cliente ou telefone"
            aria-label="Buscar conversa"
          />
        </div>

        {requestedLeadId && !selectedConversation && <p role="status">Nenhuma conversa disponível para este contato.</p>}
        {canManageInbox&&(menuOpen||(requestedLeadId&&!selectedConversation))&&<form className={styles.sessionForm} onSubmit={openInternalSession}>
          <label htmlFor="inbox-lead-select">Nova conversa</label>
          <select id="inbox-lead-select" name="leadId" key={requestedLeadId} defaultValue={requestedLeadId ?? ""}>
            <option value="">Selecione um lead</option>
            {crmState.leads.map((lead) => (
              <option key={lead.id} value={lead.id}>{lead.name}</option>
            ))}
          </select>
          <button type="submit">Abrir conversa</button>
        </form>}

        <div className={styles.conversations}>
          {filteredConversations.length === 0 ? (
            <div className={styles.conversationEmpty}>
              <strong>{inboxState.conversations.length === 0 ? 'Nenhuma conversa ainda' : 'Nenhuma conversa encontrada'}</strong>
              <p>{inboxState.conversations.length === 0 ? 'Abra uma conversa com um lead ou aguarde a entrada pelo WhatsApp.' : 'Tente outro termo de busca.'}</p>
            </div>
          ) : (
            filteredConversations.map((conversation) => {
              const lead = leadsById.get(conversation.leadId);
              const thread = index.byThread.get(conversation.id) ?? [];
              const lastMessage = thread.at(-1);
              const lastExternal = [...thread].reverse().find(m=>m.type!=='internal_note' && !['pending','failed'].includes(m.deliveryStatus));
              const indicator = conversationIndicator({
                lastMessageFrom: lastExternal?.direction==='inbound' ? 'them' : 'us',
                automation: {botActive: conversation.id===selectedConversationId && automationStatus.salesBot==='running'},
              });
              return (
                <div className={styles.hpThread} key={conversation.id}>
                  {bulk&&<input type="checkbox" aria-label="Selecionar conversa" checked={checked.includes(conversation.id)} onChange={e=>setChecked(e.target.checked?[...checked,conversation.id]:checked.filter(id=>id!==conversation.id))}/>}
                <ConversationButton
                  conversation={conversation}
                  leadName={lead?.name}
                  contact={lead?.whatsapp || lead?.email}
                  preview={[lists.info(conversation).unread?lists.info(conversation).unread+" não lidas":"",...lists.info(conversation).labels,indicator?.label,lastMessage?.text || (lastMessage ? messageTypeLabel(lastMessage.type) : 'Sem mensagens ainda')].filter(Boolean).join(' · ')}
                  selected={conversation.id === selectedConversationId}
                  onClick={() => {selectConversation(conversation.id);void lists.mark(conversation.id)}}
                /></div>
              );
            })
          )}
        </div>
      </aside>
      <aside className={profileVisible ? styles.contextPane : styles.contextPaneHidden} aria-label="Perfil do cliente">
        {selectedLead && selectedConversation ? (
          <>
            <header className={styles.profileHeader}>
              <button aria-label="Fechar perfil" type="button" className={styles.threadIcon} onClick={()=>setProfileVisible(false)}><X size={16}/></button>
              <div className={styles.profileAvatar} aria-hidden="true">
                {selectedLead.name.slice(0, 2).toUpperCase()}
              </div>
              <div className={styles.profileIdentity}>
                <span>Perfil do cliente</span>
                <h2>{selectedLead.name}</h2>
                <p>{selectedLead.whatsapp || selectedLead.email || 'Contato não informado'}</p>
              </div>
            </header>

            <section className={styles.contextSection}>
              <div className={styles.sectionHeading}>
                <h3>Funil e responsável</h3>
                <span>CRM</span>
              </div>
              <label className={styles.fieldLabel}>
                <span>Etapa do lead</span>
                <select value={selectedLead.stageId ?? ''} onChange={(event) => updateStage(event.target.value)}>
                  <option value="">Sem etapa</option>
                  {activePipelines.map((pipeline) => (
                    <optgroup key={pipeline.id} label={pipeline.name}>
                      {crmService.getStages(pipeline.id).map((stage) => (
                        <option key={stage.id} value={stage.id}>{stage.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {activePipelines.length === 0 && <small>Nenhum funil ativo configurado.</small>}

              <label className={styles.fieldLabel}>
                <span>Responsável</span>
                <select value={selectedLead.assigneeId ?? ''} onChange={(event) => updateAssignee(event.target.value)}>
                  <option value="">Sem responsável</option>
                  {assignees.map((assignee) => (
                    <option key={assignee.id} value={assignee.id}>{assignee.name}</option>
                  ))}
                </select>
              </label>
            </section>

            <section className={styles.contextSection}>
              <div className={styles.sectionHeading}>
                <h3>Tags</h3>
                <span>{selectedLead.tagIds.length}</span>
              </div>
              <div className={styles.tags}>
                {selectedLead.tagIds.length === 0 && <small>Nenhuma tag aplicada.</small>}
                {selectedLead.tagIds.map((tagId) => {
                  const tag = crmState.tags.find((item) => item.id === tagId);
                  if (!tag) return null;
                  return (
                    <button type="button" key={tag.id} onClick={() => removeTag(tag.id)} title="Remover tag">
                      {tag.name}<span>×</span>
                    </button>
                  );
                })}
              </div>
              {availableTags.length > 0 && (
                <select value="" onChange={(event) => addTag(event.target.value)}>
                  <option value="">Adicionar tag existente…</option>
                  {availableTags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
                </select>
              )}
              <form className={styles.inlineCreator} onSubmit={createAndApplyTag}>
                <input name="tagName" required placeholder="Criar nova tag" />
                <button type="submit">Criar</button>
              </form>
            </section>

            <section className={styles.contextSection}>
              <div className={styles.sectionHeading}>
                <h3>Campos personalizados</h3>
                <span>{crmState.customFieldDefinitions.filter((field) => field.active).length}</span>
              </div>
              <div className={styles.customFieldsList}>
                {crmState.customFieldDefinitions.filter((field) => field.active).length === 0 ? (
                  <small>Nenhum campo criado ainda.</small>
                ) : (
                  crmState.customFieldDefinitions.filter((field) => field.active).map((field) => (
                    <InboxCustomFieldEditor
                      key={field.id}
                      field={field}
                      value={selectedLead.customFields[field.id] ?? null}
                      onChange={(value) => updateCustomField(field.id, value)}
                    />
                  ))
                )}
              </div>

              <details className={styles.fieldCreator}>
                <summary>+ Criar campo personalizado</summary>
                <form onSubmit={createCustomFieldDefinition}>
                  <input name="name" required placeholder="Nome do campo" />
                  <select name="type" defaultValue="text">
                    <option value="text">Texto</option>
                    <option value="number">Número</option>
                    <option value="currency">Valor</option>
                    <option value="date">Data</option>
                    <option value="datetime">Data e hora</option>
                    <option value="boolean">Sim/Não</option>
                    <option value="select">Lista, uma opção</option>
                    <option value="multiselect">Lista, múltiplas opções</option>
                  </select>
                  <input name="options" placeholder="Opções separadas por vírgula" />
                  <button type="submit">Criar campo</button>
                </form>
              </details>
            </section>

            <section className={styles.contextSection}>
              <div className={styles.sectionHeading}>
                <h3>Dados do lead</h3>
                <span>Origem</span>
              </div>
              <dl>
                <dt>Origem</dt><dd>{selectedLead.source || 'Não informada'}</dd>
                <dt>Interesse</dt><dd>{selectedLead.interest?.label || 'Não informado'}</dd>
                <dt>Página</dt><dd>{selectedLead.sourcePage || selectedLead.sourceAction || 'Não informada'}</dd>
                <dt>Entrada</dt><dd>{selectedLead.sourceOccurredAt ? formatRuntimeDateTime(selectedLead.sourceOccurredAt) : 'Não informada'}</dd>
              </dl>
            </section>

            <section className={styles.contextSection}>
              <div className={styles.sectionHeading}>
                <h3>Próxima ação</h3>
                <span>{leadTasks.filter((task) => task.status === 'pending').length}</span>
              </div>
              <form className={styles.taskForm} onSubmit={createTask}>
                <input name="title" required placeholder="Ex.: retornar amanhã" />
                <input name="dueAt" type="datetime-local" />
                <button type="submit">Adicionar tarefa</button>
              </form>
              {leadTasks.filter((task) => task.status === 'pending').slice(0, 3).map((task) => (
                <div className={styles.task} key={task.id}>
                  <strong>{task.title}</strong>
                  <span>{task.dueAt ? formatRuntimeDateTime(task.dueAt) : 'Sem prazo'}</span>
                </div>
              ))}
            </section>

            <section className={styles.contextSection}>
              <details className={styles.automationPanel}>
                <summary>Automação do atendimento</summary>
                <div className={styles.automationGrid}>
                  <AutomationControl
                    label="SalesBot"
                    status={automationStatus.salesBot}
                    options={salesBots}
                    selectedId={selectedBotId}
                    onSelectedIdChange={setSelectedBotId}
                    onStart={() => void startSalesBot()}
                    onPause={() => void pauseSalesBot()}
                  />
                </div>
              </details>
            </section>
          </>
        ) : (
          <>
            <header className={styles.profileHeader}>
              <div className={styles.profileAvatar}>?</div>
              <div className={styles.profileIdentity}>
                <span>Perfil do cliente</span>
                <h2>Nenhum lead aberto</h2>
                <p>Selecione uma conversa para operar o CRM.</p>
              </div>
            </header>
            <div className={styles.profileEmpty}>
              <strong>Etapa, tags e campos ficam aqui.</strong>
              <p>Quando uma conversa for selecionada, esta lateral vira o painel operacional do lead.</p>
            </div>
          </>
        )}
      </aside>

      <main className={styles.chatPane} aria-label="Chat do atendimento">
        {selectedConversation && selectedLead ? (
          <>
            <header className={styles.chatHeader}>
              <div className={styles.chatContact}>
                <div className={styles.chatAvatar}>{selectedLead.name.slice(0, 1).toUpperCase()}</div>
                <div>
                  <strong>{selectedLead.name}</strong>
                  <span>{selectedLead.whatsapp || selectedLead.email || 'Contato não informado'}</span>
                </div>
              </div>
              <div className={styles.threadActions}>
                <button type="button" className={styles.threadIcon} aria-label={profileVisible?'Ocultar perfil do lead':'Ver perfil do lead'} title={profileVisible?'Ocultar perfil':'Ver perfil do lead'} aria-pressed={profileVisible} onClick={()=>setProfileVisible(v=>!v)}><UserRound size={18}/></button>
                <button type="button" className={styles.threadIcon} aria-label="Buscar na conversa" title="Buscar na conversa" aria-pressed={finding} onClick={()=>find(v=>!v)}><Search size={18}/></button>
                <button type="button" className={styles.threadIcon} aria-label="Favoritar conversa" title="Favoritar conversa neste navegador" aria-pressed={lists.favorite(selectedConversation.id)} onClick={()=>lists.toggleFavorite(selectedConversation.id)}><Star size={18} fill={lists.favorite(selectedConversation.id)?'currentColor':'none'}/></button>
                {canManageInbox&&<button className={styles.whatsappWebButton} disabled={busy||recording||requestingMic||dictating||mediaBusy||textBusy} onClick={()=>void applyOne(selectedConversation)}>{lists.info(selectedConversation).closed?'Reabrir':'Marcar resolvido'}</button>}
              </div>
              <div className={styles.chatStatusStack}>
                {automationLabel ? <span className={styles.interactionBadge}>{automationLabel}</span> : null}
                <TransportBadge conversation={selectedConversation} />
                {canManageInbox && selectedConversation.channel==='whatsapp' && <CreateGroup key={selectedConversation.id} chatId={selectedConversation.id} name={selectedLead.name} className={styles.whatsappWebButton} onSuccess={setFeedback}/>}
                <button className={styles.whatsappWebButton} type="button" onClick={openWhatsAppWeb}>
                  Abrir WhatsApp Web
                </button>
              </div>
            </header>

            {reactions.error && <div role="alert" className={styles.hpBar}>{reactions.error}<button type="button" onClick={reactions.reload}>Atualizar</button></div>}
            <div ref={scope} className={styles.messageArea}>
              {finding&&<div className={styles.findBar}>
                <input type="search" aria-label="Pesquisar mensagens" placeholder="Pesquisar mensagens" autoFocus value={needle}
                  onKeyDown={e=>{if(e.key==='Escape')find(false);if(e.key==='Enter'&&hits.length)locate(m=>(m+1)%hits.length)}}
                  onChange={e=>{search(e.target.value);locate(0)}}/>
                <span role="status">{hits.length?(match%hits.length)+1:0} / {hits.length}</span>
                <button aria-label="Anterior" disabled={!hits.length} onClick={()=>locate(m=>(m+hits.length-1)%hits.length)}>↑</button>
                <button aria-label="Próxima" disabled={!hits.length} onClick={()=>locate(m=>(m+1)%hits.length)}>↓</button>
                <button aria-label="Fechar busca" onClick={()=>find(false)}>×</button>
              </div>}
              {messages.length === 0 ? (
                <div className={styles.chatEmpty}>
                  <div className={styles.chatEmptyIcon}>💬</div>
                  <strong>Chat aberto</strong>
                  <p>A conversa está pronta. As mensagens reais de WhatsApp aparecerão aqui em ordem cronológica.</p>
                </div>
              ) : (
                messages.map((message) => (
                  <article
                    key={message.id} data-found={message.id===hit}
                    className={message.direction === 'outbound' ? styles.outboundMessage : styles.inboundMessage}
                  >
                    {message.text && (
                      <>
                        <p>{message.text}</p>
                        <button
                          type="button"
                          className={styles.copyMessage}
                          onClick={() => { void copyMessage(message.text ?? ''); }}
                        >
                          Copiar
                        </button>
                      </>
                    )}
                    {message.attachment && <div className={'hp-agenda '+styles.inboxMedia}>
                      <MediaAttachment msg={message.attachment} kind={message.type} mine={message.direction==='outbound'}/>
                    </div>}
                    {selectedConversation.channel==='whatsapp' && message.externalMessageId && message.type!=='internal_note'
                      && ['received','sent'].includes(message.deliveryStatus) && (
                      <ReactionBar conversationId={selectedConversation.id} messageId={message.id}
                        items={reactions.entries.get(message.externalMessageId)} refresh={reactions.reload}
                        manage={canManageInbox} online={selectedConversation.transportStatus==='connected'}/>
                    )}
                    <footer>
                      <span>{messageTypeLabel(message.type)} · {deliveryStatusLabel(message.deliveryStatus)}</span>
                      <small>{formatRuntimeTime(message.createdAt)}</small>
                    </footer>
                  </article>
                ))
              )}
              <div ref={messageEndRef} />
            </div>

            <div className={styles.composerArea}>
              <div className={styles.composerTools}>
                <div className={'hp-agenda '+styles.inboxMedia}>
                  <button type="button" className={styles.composerAction} disabled={!canManageInbox||recording||textBusy} title="Emoji" aria-label="Emoji" aria-expanded={emojiOpen} onClick={()=>setEmojiOpen(o=>!o)}><Smile size={16}/></button>
                  {emojiOpen&&<EmojiPicker onClose={()=>setEmojiOpen(false)} onPick={value=>{
                    const t=draftRef.current;
                    if(t&&!t.disabled){t.setRangeText(value,t.selectionStart,t.selectionEnd,'end');t.focus();}
                    setEmojiOpen(false);
                  }}/>}
                </div>
                {canManageInbox&&<DictationButton key={selectedConversation.id} className={styles.composerAction}
                  draft={draftRef} active={dictating} busy={mediaBusy||recording||textBusy||requestingMic}
                  onActive={setDictating} onMessage={setFeedback}/>}
                {recording&&<button type="button" aria-label="Descartar gravação" title="Descartar gravação" onClick={discardRecording} className={styles.composerAction}><Trash2 size={16}/></button>}
                <label className={styles.attachButton}>
                  <span>{mediaBusy ? 'Enviando…' : 'Anexar'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,audio/ogg,audio/webm,audio/mpeg,audio/mp4,video/mp4,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip,application/octet-stream"
                    disabled={!canManageInbox||mediaBusy||recording||textBusy||dictating||requestingMic}
                    onChange={(event) => { void submitMedia(event); }}
                  />
                </label>
                <button
                  className={styles.composerAction}
                  type="button"
                  onClick={() => {
                    if (automationStatus.salesBot === 'running') {
                      void pauseSalesBot();
                      return;
                    }
                    if (salesBots.length === 0) {
                      setFeedback('Nenhum SalesBot ativo disponível.');
                      return;
                    }
                    setAutomationPicker((current) => current === 'salesbot' ? null : 'salesbot');
                  }}
                >
                  {automationStatus.salesBot === 'running' ? 'Pausar SalesBot' : 'Enviar SalesBot'}
                </button>
                <button
                  className={profileVisible ? `${styles.composerAction} ${styles.composerActionActive}` : styles.composerAction}
                  type="button"
                  onClick={() => setProfileVisible((value) => !value)}
                  aria-pressed={profileVisible}
                >
                  Perfil do cliente
                </button>
                <span className={styles.composerHint}>{canManageInbox&&selectedConversation.channel==='whatsapp'?<OriginPicker key={selectedConversation.id} chatId={selectedConversation.id}/>: 'WhatsApp'}</span>
              </div>
              {automationPicker === 'salesbot' && (
                <div className={styles.automationPicker}>
                  <strong>Escolha o SalesBot</strong>
                  {salesBots.map((bot) => (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => {
                        setSelectedBotId(bot.id);
                        setAutomationPicker(null);
                        void startSalesBot(bot.id);
                      }}
                    >
                      {bot.name}
                    </button>
                  ))}
                </div>
              )}

              <form key={selectedConversation.id} className={styles.composer} onSubmit={submitText}>
                <textarea
                  key={selectedConversation.id}
                  ref={draftRef}
                  name="message"
                  rows={2}
                  placeholder="Digite uma mensagem…"
                  disabled={!canManageInbox||recording||textBusy}
                />
                <button
                  type="button"
                  className={recording ? `${styles.micButton} ${styles.micButtonRecording}` : styles.micButton}
                  onClick={toggleRecording}
                  disabled={!canManageInbox || mediaBusy || textBusy || dictating || requestingMic}
                  aria-label={recording ? 'Enviar áudio' : 'Gravar áudio para enviar'}
                  title={recording ? 'Enviar áudio' : 'Gravar áudio para enviar'}
                >
                  <span aria-hidden="true">{recording ? '■' : '🎙'}</span>
                  {recording ? <small>{formatRecordingTime(recordingSeconds)}</small> : null}
                </button>
                <button type="submit" disabled={!canManageInbox || mediaBusy || textBusy || recording || dictating || requestingMic}>{textBusy ? 'Enviando...' : 'Enviar'}</button>
              </form>

            </div>
          </>
        ) : (
          <>
            <header className={styles.chatHeader}>
              <div className={styles.chatContact}>
                <div className={styles.chatAvatar}>H</div>
                <div>
                  <strong>Chat da Inbox</strong>
                  <span>Selecione uma conversa na lista à esquerda</span>
                </div>
              </div>
              <span className={styles.transportBadge}>Aguardando conversa</span>
            </header>
            <div className={styles.messageArea}>
              <div className={styles.chatEmpty}>
                <div className={styles.chatEmptyIcon}>💬</div>
                <strong>Selecione uma conversa</strong>
                <p>O histórico de mensagens ficará no chat e o perfil comercial pode ser aberto ou fechado pelo botão abaixo.</p>
              </div>
            </div>
            <div className={styles.composerArea}>
              <div className={styles.composer}>
                <textarea rows={2} placeholder="Selecione uma conversa para começar" disabled />
                <button type="button" disabled>Enviar</button>
              </div>
            </div>
          </>
        )}
      </main>

    </section>
  );
}

function InboxCustomFieldEditor({
  field,
  value,
  onChange,
}: {
  field: CustomFieldDefinition;
  value: CustomFieldValue;
  onChange: (value: CustomFieldValue) => void;
}) {
  if (field.type === 'boolean') {
    return (
      <label className={styles.customField}>
        <span>{field.name}</span>
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <label className={styles.customField}>
        <span>{field.name}</span>
        <select
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value || null)}
        >
          <option value="">Não informado</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === 'multiselect') {
    const selectedValues = Array.isArray(value) ? value : [];
    return (
      <label className={styles.customField}>
        <span>{field.name}</span>
        <select
          multiple
          value={selectedValues}
          onChange={(event) => onChange(
            Array.from(event.target.selectedOptions, (option) => option.value),
          )}
        >
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className={styles.customField}>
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
          if (!event.target.value) {
            onChange(null);
            return;
          }
          onChange(field.type === 'number' || field.type === 'currency'
            ? Number(event.target.value)
            : event.target.value);
        }}
      />
    </label>
  );
}

function ConversationButton({
  conversation,
  leadName,
  contact,
  preview,
  selected,
  onClick,
}: {
  conversation: InboxConversation;
  leadName?: string;
  contact?: string;
  preview?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={selected ? `${styles.conversationButton} ${styles.selectedConversation}` : styles.conversationButton}
      onClick={onClick}
    >
      <span className={styles.conversationAvatar} aria-hidden="true">
        {(leadName || '?').slice(0, 1).toUpperCase()}
      </span>
      <span className={styles.conversationCopy}>
        <span className={styles.conversationTopline}>
          <strong>{leadName || 'Lead não encontrado'}</strong>
          <small>{conversation.lastMessageAt ? formatRuntimeTime(conversation.lastMessageAt) : ''}</small>
        </span>
        <span className={styles.conversationPreview}>{preview || contact || conversation.channel}</span>
        <span className={styles.conversationMeta}>
          <span>{conversation.channel}</span>
          <span>{conversation.transportStatus === 'connected' ? 'Conectado' : 'Não conectado'}</span>
        </span>
      </span>
    </button>
  );
}

function TransportBadge({ conversation }: { conversation: InboxConversation }) {
  const label = conversation.transportStatus === 'connected'
    ? 'Canal conectado'
    : conversation.transportStatus === 'error'
      ? 'Erro no canal'
      : 'Canal não conectado';
  return <span className={styles.transportBadge}>{label}</span>;
}

function AutomationControl({
  label,
  status,
  options,
  selectedId,
  onSelectedIdChange,
  onStart,
  onPause,
}: {
  label: string;
  status: string;
  options: AutomationOption[];
  selectedId: string;
  onSelectedIdChange: (id: string) => void;
  onStart: () => void;
  onPause: () => void;
}) {
  const running = status === 'running';
  return (
    <div className={styles.automationControl}>
      <div>
        <strong>{label}</strong>
        <span>{statusLabel(status)}</span>
      </div>
      <select
        value={selectedId}
        onChange={(event) => onSelectedIdChange(event.target.value)}
        disabled={running}
        aria-label={`Selecionar ${label}`}
      >
        <option value="">Selecione…</option>
        {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
      {options.length === 0 && <small>Nenhum recurso ativo configurado.</small>}
      <div>
        <button type="button" onClick={onStart} disabled={!selectedId || running}>Iniciar</button>
        <button type="button" onClick={onPause} disabled={!running}>Pausar</button>
      </div>
    </div>
  );
}

function formatRecordingTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remaining = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remaining}`;
}

function deliveryStatusLabel(status: string) {
  const labels: Record<string, string> = {
    received: 'Recebida',
    pending: 'Enviando',
    sent: 'Enviada',
    failed: 'Falhou',
  };
  return labels[status] ?? status;
}

function mediaTypeFromMime(mimeType: string): Exclude<MessageType, 'text' | 'form' | 'internal_note'> | null {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'video/mp4') return 'video';
  if (
    mimeType === 'text/plain'
    || mimeType === 'application/pdf'
    || mimeType === 'application/msword'
    || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    || mimeType === 'application/vnd.ms-excel'
    || mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    || mimeType === 'application/vnd.ms-powerpoint'
    || mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    || mimeType === 'application/zip'
    || mimeType === 'application/octet-stream'
  ) return 'document';
  return null;
}

function messageTypeLabel(type: MessageType): string {
  const labels: Record<MessageType, string> = {
    text: 'Texto',
    audio: 'Áudio',
    image: 'Imagem',
    video: 'Vídeo',
    document: 'Documento',
    form: 'Formulário',
    internal_note: 'Nota interna',
  };
  return labels[type];
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    unavailable: 'Selecione um recurso',
    idle: 'Disponível',
    running: 'Em execução',
    paused: 'Pausado',
  };
  return labels[status] ?? status;
}
