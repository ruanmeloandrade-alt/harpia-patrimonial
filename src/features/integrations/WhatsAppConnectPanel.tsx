import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, QrCode } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../shared/crm/dialog';
import { Button } from '../../shared/crm/button';
import { controlWhatsApp, listWhatsAppSessions, createWhatsAppSession, type WhatsAppSession } from './whatsappControl';

const status:Record<string,string> = {connected:'Conectado',reauth_required:'Pareamento necessário',degraded:'Conexão degradada',connecting:'Conectando',not_connected:'Desconectado',disconnected:'Desconectado',error:'Erro'};
export function WhatsAppConnectPanel({onClose}:{onClose:()=>void}){
 const [sessions,setSessions]=useState<WhatsAppSession[]>([]);
 const [busy,setBusy]=useState(true),[message,setMessage]=useState('');
 const [choice,setChoice]=useState<WhatsAppSession|null>(null),[showNewForm,setShowNewForm]=useState(false);
 const [activeSession,setActive]=useState(''),[qr,setQr]=useState(''),[phone,setPhone]=useState('');
 const [connected,setConnected]=useState(false),[qrFailed,setFailed]=useState(false);
 const operation=useRef(0);
 const [revision,restartPoll]=useState(0);
 async function refresh(){
  const token=++operation.current;
  setBusy(true);setMessage('');setActive('');setQr('');setFailed(false);setConnected(false);setPhone('');
  setChoice(null);setShowNewForm(false);
  try{
   const result=await listWhatsAppSessions();
   if(token!==operation.current)return;
   if(!Array.isArray(result)||result.some(s=>!s.sessionId)||new Set(result.map(s=>s.sessionId)).size!==result.length)throw Error();
   setSessions(result);
  }catch{if(token===operation.current){setSessions([]);setMessage('Não foi possível listar as sessões da Hárpia. Atualize para tentar novamente.')}}
  finally{if(token===operation.current)setBusy(false)}
 }
 useEffect(()=>{void refresh();return ()=>{operation.current++}},[]);
 // Opening the dialog is read-only. An operator must explicitly select and confirm a number.
 async function start(){
  if(busy||(!choice&&!showNewForm))return;
  const token=++operation.current;
  setMessage('');setBusy(true);setQr('');setFailed(false);setPhone('');
  try {
   if(choice){
    const current=await controlWhatsApp('status',choice.sessionId);
    if(token!==operation.current)return;
    if(current.sessionId!==choice.sessionId)throw Error();
    if(current.status==='connected'){setConnected(true);setPhone(current.phoneNumber||'');setActive(choice.sessionId);return}
    if(!current.qrAvailable){const joined=await controlWhatsApp('connect',choice.sessionId);if(joined.sessionId!==choice.sessionId)throw Error()}
    if(token===operation.current)setActive(choice.sessionId);
   }else{
    const created=await createWhatsAppSession();
    if(token===operation.current)setActive(created.sessionId);
   }
  }catch{if(token===operation.current)setMessage('Não foi possível iniciar o pareamento. Atualize a lista de sessões antes de tentar novamente.')}
  finally{if(token===operation.current)setBusy(false)}
 }
 // Retry applies only to the session confirmed by this operator. Never create another one.
 async function retry(action:'connect'|'reconnect') {
  if(busy||connected||!activeSession)return;
  const token=++operation.current;
  setBusy(true);setMessage('');setQr('');setFailed(false);
  try{
   const state=await controlWhatsApp('status',activeSession);
   if(token!==operation.current)return;
   if(state.sessionId!==activeSession)throw Error();
   if(state.status==='connected'){setConnected(true);setPhone(state.phoneNumber||'');return}
   if(action==='reconnect'||!state.qrAvailable){
    const next=await controlWhatsApp(action,activeSession);
    if(next.sessionId!==activeSession)throw Error();
   }
   if(token===operation.current)restartPoll(i=>i+1);
  }catch{
   if(token===operation.current){setFailed(true);setMessage('Não foi possível recuperar a sessão selecionada. Confira o estado do conector.')}
  }finally{if(token===operation.current)setBusy(false)}
 }
 useEffect(()=>{
  if(!activeSession||connected||qrFailed||busy)return;
  const token=operation.current;
  let closed=false,timer:number|undefined;
  const expired=window.setTimeout(()=>{closed=true;window.clearTimeout(timer);setQr('');setFailed(true)},120000);
  const valid=()=>!closed&&token===operation.current;
  async function poll(){
   try {
    const s=await controlWhatsApp('status',activeSession);
    if(!valid())return;
    if(s.sessionId!==activeSession)throw Error();
    if(s.status==='connected'){setQr('');setPhone(s.phoneNumber||'');setConnected(true);return}
    if(s.qrAvailable===false){setQr('')}
    else {
     const result=await controlWhatsApp('qr',activeSession);
     if(!valid())return;
     if(result.sessionId!==activeSession||!result.svg?.trim().startsWith('<svg'))throw Error();
     setQr('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(result.svg));
    }
   }catch{if(valid())setQr('')}
   if(valid())timer=window.setTimeout(poll,3000);
  }
  void poll();
  return ()=>{closed=true;window.clearTimeout(timer);window.clearTimeout(expired)};
 },[activeSession,connected,qrFailed,busy,revision]);
 return <Dialog open onOpenChange={open=>{if(!open)onClose()}}>
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
     <DialogHeader>
      <DialogTitle>WhatsApp Web</DialogTitle>
      <DialogDescription>Conecte os números de WhatsApp da Hárpia Patrimonial escaneando o QR Code. Cada número fica separado por sessão para organizar atendimento, vendas e suporte.</DialogDescription>
     </DialogHeader>
     {message&&<p role="alert" className="text-sm text-destructive">{message}</p>}
     {busy&&<p role="status" className="flex items-center gap-2"><Loader2 className="size-4 animate-spin"/>Aguarde…</p>}
     {!activeSession&&!showNewForm&&!choice&&!busy&&!message&&(
      <div className="space-y-2">
       <div className="flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold">Números cadastrados</div>
        <Button size="sm" variant="outline" onClick={()=>setShowNewForm(true)}><Plus className="h-3.5 w-3.5 mr-1"/> Novo número</Button>
       </div>
       {sessions.map((session,i)=><div key={session.sessionId} className="flex flex-wrap gap-2 items-center justify-between rounded-md border border-border bg-muted/30 p-3">
         <div className="min-w-0"><div className="text-sm font-semibold truncate">{session.phoneNumber||session.accountLabel||'Canal '+(i+1)}</div>
          <div className="text-[11px] text-muted-foreground truncate">Sessão {i+1} · {status[session.status]||'Sem confirmação'}</div>
         </div>
         <Button size="sm" variant="outline" onClick={()=>setChoice(session)}>{session.status==='connected'?'Ver':'Gerar QR'}</Button>
       </div>)}
       {!sessions.length&&<p className="text-sm">Nenhum número cadastrado.</p>}
      </div>)}
     {(showNewForm||choice)&&!activeSession&&!message&&<div className="space-y-3 pt-2 border-t border-border">
       <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold">{showNewForm?'Adicionar novo número':choice?.phoneNumber||choice?.accountLabel||'Sessão '+(sessions.indexOf(choice!)+1)}</div>
       {choice?.status==='connected'?<p>Conectado</p>:<>
       <p className="text-sm">{showNewForm?'Uma nova sessão será criada para a Hárpia.':'O QR Code será solicitado para a sessão selecionada.'}</p>
       <Button disabled={busy} onClick={()=>void start()} className="w-full">Conectar e gerar QR Code</Button></>}
     </div>}
        {activeSession && (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/30 p-4 text-center">
              {connected ? (
                <div className="space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-success mx-auto" />
                  <div className="text-sm font-semibold">Conectado</div>
                  {phone && <div className="text-xs text-muted-foreground">Número: {phone}</div>}
                </div>
              ) : qr ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <QrCode className="h-3.5 w-3.5" /> Escaneie com o WhatsApp do celular
                  </div>
                  <img
                    src={qr}
                    alt="QR Code WhatsApp Web"
                    className="mx-auto w-72 h-72 rounded-md border border-border bg-white p-3"
                  />
                  <div className="text-[11px] text-muted-foreground">
                    WhatsApp → Configurações → Aparelhos conectados → Conectar aparelho
                  </div>
                  <div className="text-[10px] text-muted-foreground/70">
                    O código é atualizado automaticamente enquanto o painel está aberto.
                  </div>
                </div>
              ) : qrFailed ? (
                <div className="space-y-2 py-6 text-sm text-destructive">
                  <AlertCircle className="h-8 w-8 mx-auto" />
                  <div className="font-semibold">QR Code não gerado</div>
                  <div className="mx-auto max-w-sm text-xs text-muted-foreground">
                    Use Atualizar QR ou recupere a conexão da sessão selecionada.
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Preparando QR Code…
                </div>
              )}
            </div>
       </div>)}
       <div className="flex flex-wrap justify-end gap-2">
        {activeSession&&!connected&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void retry('connect')}>Atualizar QR</Button>}
        {activeSession&&qrFailed&&!connected&&<Button type="button" disabled={busy} onClick={()=>void retry('reconnect')}>Recuperar conexão</Button>}
        {(message||activeSession||choice||showNewForm)&&<Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{message?'Atualizar':'Voltar'}</Button>}
        <Button variant="outline" onClick={onClose}>Fechar painel</Button>
       </div>
    </DialogContent>
  </Dialog>;
}
