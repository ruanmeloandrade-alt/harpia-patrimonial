import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../shared/crm/button';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '../../shared/crm/dialog';
import { requireSupabase } from '../../core/supabase/client';
import { useAuth } from '../../core/auth/AuthProvider';

const MB=1024*1024,chunk=20*MB;
const storage=()=>requireSupabase().storage.from('harpia-agenda');
const exts:Record<string,string>={'image/png':'png','image/jpeg':'jpg','video/mp4':'mp4','video/quicktime':'mov'};
export type PlanMedia={type:string;parts:number};
export type PostMedia={author:string;plan:string;media:PlanMedia[]};
const fileKey=(author:string,plan:string,i:number,j:number,type:string)=>[author,plan,i,j+'.'+exts[type]].join('/');
export function PlanFiles({post}:{post:PostMedia}){
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 async function download(i:number){
  setBusy(true);setFailed(false);
  try{
   const {type,parts}=post.media[i];
   if(!Object.hasOwn(exts,type)||!Number.isInteger(parts)||parts<1||parts>5)throw Error();
   const chunks:Blob[]=[];
   for(let j=0;j<parts;j++){
    const {data,error}=await storage().download(fileKey(post.author,post.plan,i,j,type));
    if(!data||error)throw Error();
    chunks.push(data);
   }
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob(chunks,{type}));
   link.download='harpia-'+(i+1)+'.'+exts[type];link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch{setFailed(true)}finally{setBusy(false)}
 }
 return <div className="flex flex-wrap gap-2">{post.media.map((_,i)=><Button key={i} disabled={busy} variant="outline" onClick={()=>void download(i)}>Baixar mídia {i+1}</Button>)}{failed&&<p role="alert">Não foi possível recuperar o arquivo.</p>}</div>
}
export function PostPlanner({date,onBack,onDone}:{date:string;onBack:()=>void;onDone:()=>void}){
 const {user}=useAuth();
 const query=useQueryClient();
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[format,setFormat]=useState('feed');
 const [files,choose]=useState<File[]>([]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!user)return;
  const form=new FormData(e.currentTarget);
  const channels=form.getAll('channels').map(String);
  const start=new Date(form.get('date')+'T'+form.get('time')+':00-03:00');
  if(!channels.length)return setError('Escolha Instagram ou Facebook.');
  if(!(start.getTime()>Date.now()))return setError('Escolha uma data e hora futuras.');
  if(format==='carousel'?files.length<2||files.length>10:files.length!==1)return setError('Selecione uma mídia ou de 2 a 10 para carrossel.');
  for(const f of files){
   if(!Object.hasOwn(exts,f.type)||!f.size||f.size>(f.type.startsWith('image/')?8:100)*MB)return setError('Confira os tipos e tamanhos indicados para as mídias.');
   if(format==='reels'&&!f.type.startsWith('video/'))return setError('Reels exige um vídeo.');
  }
  const plan=crypto.randomUUID();
  const uploaded:string[]=[];
  setBusy(true);setError('');
  try{
   const media:PlanMedia[]=[];
   for(let i=0;i<files.length;i++){
    const f=files[i],parts=Math.ceil(f.size/chunk);
    for(let j=0;j<parts;j++){
     const key=fileKey(user.id,plan,i,j,f.type);
     const {error}=await storage().upload(key,f.slice(j*chunk,(j+1)*chunk,f.type),{contentType:f.type,upsert:false});
     if(error)throw Error();
     uploaded.push(key);
    }
    media.push({type:f.type,parts});
   }
   const {error}=await requireSupabase().from('harpia_post_plans').insert({id:plan,channels,format,media,caption:String(form.get('caption')||'').trim(),start_at:start.toISOString()});
   if(error)throw Error();
   await query.invalidateQueries({queryKey:['tasks']});onDone()
  }catch{
   if(uploaded.length)await storage().remove(uploaded).catch(()=>null);
   setError('O agendamento não foi confirmado. Confira a agenda antes de tentar de novo.');
  }finally{setBusy(false)}
 }
 return <Dialog open onOpenChange={o=>{if(!o&&!busy)onBack()}}><DialogContent className="sm:max-w-xl max-h-[92dvh] overflow-y-auto">
  <DialogHeader><DialogTitle>Agendar post</DialogTitle><DialogDescription>Planejamento interno da Hárpia. A publicação automática na Meta está desativada.</DialogDescription></DialogHeader>
  <form onSubmit={submit} className="space-y-4">
   <div className="flex gap-4">{['Instagram','Facebook'].map(c=><label className="text-sm" key={c}><input type="checkbox" name="channels" defaultChecked={c==='Instagram'} value={c}/> {c}</label>)}</div>
   <div className="flex flex-wrap gap-2">{[['feed','Imagem ou vídeo'],['carousel','Carrossel'],['reels','Reels']].map(([id,name])=><Button type="button" variant={id===format?'default':'outline'} size="sm" aria-pressed={id===format} key={id} onClick={()=>{setFormat(id);choose([])}}>{name}</Button>)}</div>
   <label className="block text-sm">Mídia<input key={format} className="control mt-2" type="file" required multiple={format==='carousel'} accept={format==='reels'?'video/mp4,video/quicktime':'image/png,image/jpeg,video/mp4,video/quicktime'} onChange={e=>choose(Array.from(e.currentTarget.files||[]))}/></label>
   <p className="text-xs text-muted-foreground">PNG ou JPG até 8 MB. MP4 ou MOV até 100 MB. Carrossel de 2 a 10 mídias.</p>
   <label className="block text-sm">Legenda<textarea name="caption" rows={4} maxLength={2200} className="control mt-2"/></label>
   <div className="grid grid-cols-2 gap-3 text-sm"><label>Data<input type="date" name="date" defaultValue={date} required className="control"/></label><label>Hora de Brasília<input type="time" name="time" defaultValue="10:00" required className="control"/></label></div>
   {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" disabled={busy} variant="outline" onClick={onBack}>Voltar</Button><Button type="submit" disabled={busy}>{busy?'Salvando…':'Agendar post'}</Button></div>
  </form>
 </DialogContent></Dialog>
}
