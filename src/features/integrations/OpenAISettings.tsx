import {useRef,useState} from 'react';
import {useAuth} from '../../core/auth/AuthProvider';
import {usePlatformRuntime} from '../../app/PlatformRuntime';
import {SupabaseAICredentialVault} from '../../app/integrations/supabaseAICredentialVault';
import {SupabaseAIModelRuntime} from '../../app/integrations/supabaseAIModelRuntime';
import {Button} from '../../shared/crm/button';
import {Input} from '../../shared/crm/input';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '../../shared/crm/dialog';
import {isF05SharedStorageReady} from '../automations/f05Storage';
import {useF05StorageListener} from '../automations/useF05StorageListener';
import {deleteAIProviderProfileConfirmed,listAIProviderProfiles,restoreAIProviderProfileConfirmed} from './aiProviderRepository';
import {availableModels,checkReply,connectExclusive,exclusiveConnection,executionGrants} from './openAiConnection';

const vault=new SupabaseAICredentialVault();
const runtime=new SupabaseAIModelRuntime();
function current(){
 return isF05SharedStorageReady()?exclusiveConnection(listAIProviderProfiles()):undefined;
}
type Mode='connect'|'test'|'remove';
export function OpenAISettings(){
 const auth=useAuth(),platform=usePlatformRuntime();
 const mayManage=auth.hasPermission('integrations.manage');
 const mayTest=mayManage&&executionGrants.some(k=>auth.hasPermission(k));
 const ready=platform.f05Ready&&!platform.f05Error&&!platform.f05Loading&&isF05SharedStorageReady();
 const [,refresh]=useState(0);
 useF05StorageListener(()=>refresh(n=>n+1));
 const [mode,open]=useState<Mode>();
 const input=useRef<HTMLInputElement>(null);
 const [models,setModels]=useState<string[]>([]),[model,choose]=useState('');
 const [busy,mark]=useState(false),lock=useRef(false);
 const [message,notify]=useState('');
 const [error,fail]=useState('');
 const [reply,show]=useState('');
 const profile=ready?current():undefined;
 function reset(){
   if(input.current)input.current.value='';
   setModels([]);choose('');fail('');show('');open(undefined);
 }
 function begin(which:Mode){reset();notify('');open(which);}
 async function action(){
   if(!ready||!mode||!mayManage||lock.current)return;
   lock.current=true;mark(true);fail('');show('');
   try{
     if(mode==='connect'){
       const key=input.current?.value.trim()??'';
       if(!models.length){
         const options=await availableModels(vault,key);
         setModels(options);choose(options.find(m=>m==='gpt-4.1-mini')??options[0]);return;
       }
       await connectExclusive({key,models,model,vault,current,persist:async row=>{
         if(!isF05SharedStorageReady())throw Error('Sessão indisponível.');
         await restoreAIProviderProfileConfirmed(row);
       }});
       reset();notify('OpenAI configurada para este CRM.');
     }else{
       if(!profile||current()?.id!==profile.id)throw Error('Conexão indisponível.');
       if(mode==='test'){
         show(await checkReply(runtime,profile,mayTest));return;
       }
       const previous=await deleteAIProviderProfileConfirmed(profile.id);
       try{
         const result=await vault.removeApiKey({profileId:previous.id,secretRef:previous.secretRef});
         if(result.status!=='stored')throw Error('Remoção não confirmada.');
       }catch(e){if(isF05SharedStorageReady())await restoreAIProviderProfileConfirmed(previous);throw e;}
       reset();notify('Conexão da OpenAI removida.');
     }
   }catch{
     fail(mode==='connect'?'Não foi possível concluir a conexão. Confira a chave da OpenAI, a permissão e o modelo.':
          mode==='test'?'A resposta não foi confirmada. Confira a conexão e a disponibilidade do modelo.':
          'Não foi possível confirmar a remoção. Confira se o perfil está em uso.');
   }finally{lock.current=false;mark(false);}
 }
 if(!mayManage&&!auth.hasPermission('integrations.view'))return null;
 return <div className="space-y-2 rounded-lg border border-border p-4">
   <h3 className="font-medium">OpenAI</h3>
   <p className="text-sm text-muted-foreground">{!ready?(platform.f05Error?'Configuração indisponível.':'Carregando integração…'):
    profile?'Configurada no CRM · '+profile.model:'Conecte uma chave exclusiva da Hárpia para usar a IA no CRM.'}</p>
   {mayManage&&<div className="flex flex-wrap gap-2">
    {!profile?<Button type="button" disabled={!ready||busy} onClick={()=>begin('connect')}>Conectar OpenAI</Button>:
      <Button type="button" variant="outline" disabled={busy} onClick={()=>begin('remove')}>Desconectar OpenAI</Button>}
    <Button type="button" variant="outline" disabled={!profile||busy||!mayTest} onClick={()=>begin('test')}>Testar resposta da IA</Button>
   </div>}
   {profile&&mayManage&&!mayTest&&<p className="text-xs">O teste requer permissão de gestão de IA, Inbox, automações ou SalesBot.</p>}
   {message&&<p role="status" className="text-sm">{message}</p>}
   <Dialog open={!!mode} onOpenChange={o=>{if(!o&&!lock.current)reset();}}>
    <DialogContent><DialogHeader>
     <DialogTitle>{mode==='connect'?'Conectar OpenAI':mode==='test'?'Testar resposta da IA':'Desconectar OpenAI'}</DialogTitle>
     <DialogDescription>{mode==='connect'?'Use somente a chave do projeto da Hárpia. A validação consulta os modelos disponíveis. A chave ficará no cofre do servidor.':
       mode==='test'?'O teste envia uma frase fixa à OpenAI. Pode gerar cobrança na conta conectada. Nenhum dado de cliente será enviado.':
       'A conexão exclusiva do CRM será removida do cofre. Os demais perfis serão preservados.'}</DialogDescription>
    </DialogHeader>
    {mode==='connect'&&<>
     <label className="grid gap-2 text-sm">Chave da API OpenAI
       <Input ref={input} disabled={busy} autoComplete="off" spellCheck={false} type="password" onChange={()=>{setModels([]);choose('');fail('');}}/>
     </label>
     {models.length>0&&<label className="grid gap-2 text-sm">Modelo
       <select className="rounded border bg-background p-2" disabled={busy} value={model} onChange={e=>choose(e.target.value)}>
        {models.map(m=><option key={m} value={m}>{m}</option>)}
       </select>
     </label>}
    </>}
    {error&&<p role="alert">{error}</p>}{reply&&<p role="status">{reply}</p>}
    <div className="flex flex-wrap justify-end gap-2">
     <Button type="button" variant="outline" disabled={busy} onClick={reset}>{reply?'Fechar':'Cancelar'}</Button>
     {!reply&&<Button type="button" disabled={!ready||busy||(mode==='test'&&!mayTest)} onClick={()=>void action()}>
      {busy?'Aguarde…':mode==='connect'?(models.length?'Salvar conexão':'Validar chave'):mode==='test'?'Enviar teste':'Confirmar desconexão'}
     </Button>}
    </div></DialogContent>
   </Dialog>
 </div>;
}
