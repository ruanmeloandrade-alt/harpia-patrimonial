import express from 'express';
import {registerCampaignRoutes} from './campaign-worker.mjs';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {classifyDashboardLead} from './src/core/workspace/crm.ts';
import {internalPath} from './src/core/router/crm-routes.ts';

const directory=path.dirname(fileURLToPath(import.meta.url));
const dist=path.join(directory,'dist');
const index=readFileSync(path.join(dist,'index.html'),'utf8');
const config={
  url:'https://desxomqvtjaymwwxivwq.supabase.co',
  publicKey:process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim(),
};
if(!config.publicKey?.startsWith('sb_publishable_')||process.env.VITE_SUPABASE_URL!==config.url) throw new Error('Configuração pública da Hárpia ausente ou incorreta');
const bundle=index.match(/src="\/(assets\/index-[\w-]+\.js)"/)?.[1];
if(!bundle)throw new Error('Bundle não encontrado');
const js=readFileSync(path.join(dist,bundle),'utf8');
if(!js.includes(config.url)||!js.includes(config.publicKey)||/sb_secret_[A-Za-z0-9_-]{12,}/.test(js))throw new Error('Configuração do cliente inconsistente');
const app=express();
app.disable('x-powered-by');
app.use((req,res,next)=>{
 res.set('Cache-Control','no-store');
 res.set('Referrer-Policy','no-referrer');
 res.set('X-Content-Type-Options','nosniff');
 res.set('X-Frame-Options','DENY');
 res.set('X-Robots-Tag','noindex, nofollow');
 res.set('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://desxomqvtjaymwwxivwq.supabase.co wss://desxomqvtjaymwwxivwq.supabase.co; img-src 'self' data: blob: https:; media-src 'self' blob: https:; object-src 'none'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; base-uri 'self'");
 next();
});
app.get('/healthz',(_,res)=>res.json({service:'harpia-crm',revision:process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0,12)??'local',bundle,status:'ready'}));

// All calls use the caller's own Supabase identity. No admin or provider key is used.
app.use('/api/crm',async (req,res,next)=>{
 const header=req.get('Authorization');
 if(!header||!/^Bearer [^\s]{10,4096}$/.test(header))return res.sendStatus(401);
 const db=createClient(config.url,config.publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:header}}});
 const {data:{user},error}=await db.auth.getUser(header.slice(7));
 if(error||!user)return res.sendStatus(401);
 const [profile,grants]=await Promise.all([
    db.from('user_profiles').select('account_type,is_active').eq('id',user.id).maybeSingle(),
    db.from('current_user_permissions').select('permission_key').in('permission_key',['crm.view','crm.manage'])
 ]);
 if(profile.error||grants.error)return res.sendStatus(503);
 if(profile.data?.account_type!=='internal'||!profile.data.is_active||!grants.data?.length)return res.sendStatus(403);
 res.locals.db=db;
 res.locals.owner=user.id;
 next();
});
registerCampaignRoutes(app);
async function fetchAll(db,relation,fields){
 const result=[];
 for(let i=0;;i+=250){
  const {data,error}=await db.from(relation).select(fields).order('id').range(i,i+249);
  if(error)throw error;
  result.push(...data);
  if(data.length<250)return result;
 }
}
app.get('/api/crm/resumo',async (req,res)=>{
 const db=res.locals.db;
 const [stages,leads]=await Promise.all([fetchAll(db,'crm_pipeline_stages','id,pipeline_id,name'),fetchAll(db,'crm_leads','id,pipeline_id,stage_id,source_metadata,source,created_at')]);
 const names=new Map(stages.map(s=>[s.id,s.name]));
 const {from,to}=req.query;
 if([from,to].some(d=>d!==undefined&&(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))))||from&&to&&from>to)return res.sendStatus(400);
 const totals={won:0,lost:0,open:0};
 let count=0,proposals=0,negotiations=0,pipelineValue=0;
 const groups=new Map();
 const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 for(const lead of leads){
  const day=stamp.format(new Date(lead.created_at));
  if((from&&day<from)||(to&&day>to))continue;
  const stage=names.get(lead.stage_id)??'';
  const type=classifyDashboardLead(lead,stage);
  totals[type]++;count++;
  const src=lead.source||'Sem origem';
  groups.set(src,(groups.get(src)||0)+1);
  if(type==='open' && /proposta/i.test(stage))proposals++;
  if(type==='open' && /negocia/i.test(stage))negotiations++;
  const value=Number(lead.source_metadata?.value);
  if(type==='open'&&Number.isFinite(value)&&value>=0)pipelineValue+=value;
 }
 res.json({totals,count,proposals,negotiations,pipelineValue,origins:[...groups.entries()].map(([label,value])=>({label,value}))});
});
app.use('/api',(_,res)=>res.sendStatus(404));
app.get(['/', '/login'],(req,res)=>res.redirect(302,'/auth'+(req.originalUrl.includes('?')?req.originalUrl.slice(req.originalUrl.indexOf('?')):'')));
app.get(['/pedidos','/crm/estoque','/crm/produtos'],(_,res)=>res.redirect(302,'/dashboard'));
app.get('/inbox',(_,res)=>res.redirect(302,'/inbox/leads'));
app.get('/favicon.ico',(_,res)=>res.sendFile(path.join(dist,'assets/brand/harpia-crest-monochrome-cropped.png')));
app.use(express.static(dist,{index:false,redirect:false,dotfiles:'deny'}));
app.get(/.*/,(req,res)=>{
 if(/^\/interno(?:\/|$)/.test(internalPath(req.path))||/^\/(?:sistema|entrar|cadastro|cliente|conta|nova-senha|recuperar-senha)\/?$/.test(req.path))return res.type('html').send(index);
 if(/^\/(?:empreendimentos|imoveis|contato|alugar|vender)\/?$/.test(req.path))return res.redirect(302,'https://harpiapatrimonial.com'+req.originalUrl);
 return res.status(404).type('text').send('Endereço não encontrado.');
});
app.use((_err,_req,res,_next)=>res.status(503).json({error:'Serviço temporariamente indisponível.'}));
const port=Number(process.env.PORT||3000);
const host=process.env.RAILWAY_SERVICE_ID?'0.0.0.0':'127.0.0.1';
app.listen(port,host,()=>console.log('Hárpia CRM disponível',port));
