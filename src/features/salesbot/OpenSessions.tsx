import {useEffect,useState} from 'react';
import {Loader2,RefreshCw,Square} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '../../shared/crm/dialog';
import {requireSupabase} from '../../core/supabase/client';
import {openSession,stopOne} from './editorActions';
import type {SalesBotExecutionLog,SalesBotDefinition} from './types';

const key='harpia:f05:salesbot-executions';
async function read(){
  const {data,error}=await requireSupabase().from('f05_shared_storage').select('revision,value').eq('storage_key',key).single();
  if(error||!Array.isArray(data?.value))throw Error('Não foi possível consultar as sessões.');
  return {revision:Number(data.revision),runs:data.value as unknown as SalesBotExecutionLog[]};
}
export function OpenSessions({bot,close,canManage}:{bot:SalesBotDefinition;close:()=>void;canManage:boolean}){
  const [sessions,setSessions]=useState<SalesBotExecutionLog[]>([]);
  const [loading,setLoading]=useState(true),[stopping,setStopping]=useState(''),[version,refresh]=useState(0);
  const [error,setError]=useState(''),[status,setStatus]=useState('');
  useEffect(()=>{
    let alive=true;
    setLoading(true);setError('');
    void read().then(({runs})=>{if(alive)setSessions(runs.filter(run=>openSession(run,bot.id)))})
      .catch(()=>{if(alive)setError('Falha ao consultar sessões. Tente novamente.')})
      .finally(()=>{if(alive)setLoading(false)});
    return ()=>{alive=false};
  },[bot.id,version]);
  async function stop(id:string){
    if(!canManage||stopping)return;
    setStopping(id);setStatus('');
    try{
      const {runs,revision}=await read();
      const next=stopOne(runs,bot.id,id);
      const {error,data}=await requireSupabase().rpc('save_f05_shared_storage',{
        p_storage_key:key,p_expected_revision:revision,p_value:JSON.parse(JSON.stringify(next))
      });
      if(error||data===null)throw Error();
      setStatus('Execução interrompida. Uma ação já em andamento ainda pode ser concluída.');
    }catch{setStatus('A interrupção não foi confirmada. Confira a sessão atualizada.')}
    finally{setStopping('');refresh(v=>v+1)}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!stopping)close()}}>
    <DialogContent className="hp-agenda max-w-2xl">
      <DialogHeader>
        <DialogTitle className="text-sm font-semibold">Sessões abertas · {bot.name}</DialogTitle>
        <DialogDescription>Confira as execuções em andamento e as que aguardam resposta ou horário.</DialogDescription>
      </DialogHeader>
      <button type="button" title="Atualizar sessões" aria-label="Atualizar sessões" className="absolute right-12 top-4 text-muted-foreground hover:text-foreground" disabled={loading||!!stopping} onClick={()=>refresh(v=>v+1)}>
        <RefreshCw className={'w-4 h-4 '+(loading?'animate-spin':'')}/>
      </button>
      {status&&<p role="status">{status}</p>}
      <div className="max-h-[60vh] overflow-y-auto p-4">
      {loading?<div className="py-10 text-center text-xs"><Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin"/>Carregando sessões…</div>:
        error?<p role="alert">{error}</p>:!sessions.length?<div className="py-10 text-center text-xs border border-dashed rounded-lg">Nenhuma sessão aberta.</div>:
        <div className="space-y-2">{sessions.map(run=>
          <div key={run.id} className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{run.action || (run.status==='running'?'Em execução':'Aguardando')}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span>Início em {new Date(run.startedAt).toLocaleString('pt-BR')}</span>
                {run.resumeAt&&Date.parse(run.resumeAt)>Date.now()&&<span>Retomada em {new Date(run.resumeAt).toLocaleString('pt-BR')}</span>}
              </div>
            </div>
            {canManage&&run.serverManaged&&<button type="button" className="inline-flex shrink-0 items-center gap-1.5 rounded border border-destructive/40 px-2.5 py-1.5 text-xs text-destructive" disabled={!!stopping} onClick={()=>void stop(run.id)}>
              {stopping===run.id?<Loader2 className="w-3 h-3 animate-spin"/>:<Square className="w-3 h-3"/>} Parar
            </button>}
           </div>)}</div>}
      </div>
    </DialogContent>
  </Dialog>
}
