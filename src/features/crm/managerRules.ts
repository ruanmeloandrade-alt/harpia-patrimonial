import { requireSupabase } from '../../core/supabase/client';
export type ManagerRule = {id:string; pipeline_id:string; name:string; prompt:string; stage_ids:string[]; allowed_actions:string[]; is_default:boolean; revision:number; schedule:{frequency:string; firstRun?:string|null;timezone:string}};
type Input={id?:string;pipelineId:string;name:string;prompt:string;stageIds:string[];actions:string[];isDefault:boolean;frequency:string;firstRun:string|null;timezone:string};
const table=()=>(requireSupabase() as any).from('harpia_crm_manager_rules');
export async function managerRules({data}:{data:{pipelineId:string}}):Promise<ManagerRule[]>{
 const result=await table().select('*').eq('pipeline_id',data.pipelineId).order('updated_at',{ascending:false});
 if(result.error)throw new Error('Não foi possível carregar as regras deste funil.');
 return result.data;
}
export async function saveManagerRule({data:d}:{data:Input},rev?:number):Promise<ManagerRule>{
 const patch={name:d.name.trim(),prompt:d.prompt.trim(),stage_ids:d.stageIds,allowed_actions:d.actions,is_default:d.isDefault,schedule:{frequency:d.frequency,firstRun:d.firstRun,timezone:d.timezone}};
 if(!patch.name||!patch.prompt)throw new Error('Preencha nome e instruções.');
 if(d.frequency!=='manual'&&(!d.firstRun||!Number.isFinite(Date.parse(d.firstRun))))throw new Error('Informe a primeira execução.');
 if(d.id&&!rev) throw new Error('Reabra a regra para obter a versão atual.');
 const q=d.id?table().update(patch).eq('id',d.id).eq('pipeline_id',d.pipelineId).eq('revision',rev):table().insert({...patch,pipeline_id:d.pipelineId});
 const {data,error}=await q.select('*').maybeSingle();
 if(error?.code==='23505')throw new Error('Já existe uma regra padrão. Desmarque a anterior antes de alterar.');
 if(error||!data)throw new Error('Confira as etapas e atualize o funil antes de salvar.');
 return data;
}
