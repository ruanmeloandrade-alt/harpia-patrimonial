import type {AIProviderProfile} from './aiProviderTypes';
import type {AICredentialVaultPort} from './aiCredentialPort';
import type {AIModelRuntimePort} from './aiRuntimePort';

const prefix='harpia-openai-crm-';
export const executionGrants=['ai.manage','inbox.manage','automations.manage','salesbot.manage'];
export function exclusiveConnection(rows:AIProviderProfile[]){
 return rows.find(p=>p.id.startsWith(prefix)&&p.provider==='openai'&&p.baseUrl===''&&p.status==='ready'&&
   p.apiKeyConfigured&&p.secretRef&&p.model);
}
export function openAiFormat(key:string){
 return /^sk-[A-Za-z0-9_-]{16,}$/.test(key)&&!key.startsWith('sk-ant-');
}
const suitable=(m:string)=>/^(gpt-|o[1-9]|chatgpt-)/i.test(m)&&!/realtime|audio|image|transcrib|tts|embedding|moderation|search-preview/i.test(m);
export async function availableModels(vault:AICredentialVaultPort,key:string){
 if(!openAiFormat(key))throw Error('Formato de chave inválido.');
 const inspection=await vault.inspectApiKey({apiKey:key});
 if(inspection.status!=='identified'||inspection.provider!=='openai')throw Error('Falha ao conferir a chave da OpenAI.');
 const models=inspection.models.filter(suitable);
 if(!models.length)throw Error('Nenhum modelo de texto disponível nesta conta.');
 return models;
}
export async function connectExclusive(args:{key:string;model:string;models:string[];vault:AICredentialVaultPort;
  current:()=>AIProviderProfile|undefined;persist:(profile:AIProviderProfile)=>Promise<void>}){
 if(args.current()||!openAiFormat(args.key)||!args.models.includes(args.model)||!suitable(args.model))throw Error('Confira a conexão, a chave e o modelo.');
 const id=prefix+globalThis.crypto.randomUUID();
 const stored=await args.vault.saveApiKey({profileId:id,apiKey:args.key});
 if(stored.status!=='stored'||!stored.secretRef)throw Error('Falha ao guardar a chave.');
 const now=new Date().toISOString();
 const profile:AIProviderProfile={id,name:'OpenAI · CRM Hárpia',provider:'openai',model:args.model,baseUrl:'',status:'ready',
   apiKeyConfigured:true,secretRef:stored.secretRef,notes:'',availableModels:args.models,createdAt:now,updatedAt:now};
 try{
   if(args.current())throw Error('Já existe uma conexão.');
   await args.persist(profile);
 }catch{
   await args.vault.removeApiKey({profileId:id,secretRef:stored.secretRef});
   throw Error('Falha ao confirmar a configuração.');
 }
 return profile;
}
export async function checkReply(runtime:AIModelRuntimePort,profile:AIProviderProfile,allowed:boolean){
 if(!allowed||!exclusiveConnection([profile]))throw Error('Conexão ou permissão indisponível.');
 const answer=await runtime.invoke({profile,instructions:'Responda à verificação em português, em uma frase curta.',
    input:'Confirme que a conexão com o CRM da Hárpia está funcionando.'});
 if(answer.status!=='completed'||!answer.output.trim())throw Error('A resposta de teste não foi confirmada.');
 return answer.output.trim().slice(0,500);
}
