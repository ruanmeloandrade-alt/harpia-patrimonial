import {readFileSync} from 'node:fs';
const source=readFileSync('supabase/functions/whatsapp-transport/index.ts','utf8');
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
const url="https://harpia-patrimonial-production.up.railway.app";
let handler,granted=false,nonceAction,remote,calls=0,mode='ok';
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_ANON_KEY:'demo',SUPABASE_SERVICE_ROLE_KEY:'dummy'};
const Deno={env:{get:key=>env[key]},serve:fn=>handler=fn};
const createClient=()=>({auth:{getUser:async()=>({data:{user:{id:'operator'}}})},from(table){return {
  select(){return this},eq(){return {data:granted?[{permission_key:'inbox.manage'}]:[]}},
  delete(){return this},lt(){},insert(row){nonceAction=row.action;return {}}
}}});
const fetch=async(url,init)=>{
 calls++;remote={url,payload:JSON.parse(init.body),redirect:init.redirect};
 assert.match(init.headers.Authorization,/^Bearer nonce_/);
 if(mode==='timeout')throw Error();
 return Response.json({ok:mode==='ok',recorded:true,private:'internal-only'},{status:mode==='ok'?200:401})
};
Function("Deno","createClient","fetch",stripTypeScriptTypes(source.replace(/^import .*$/gm,'')))(Deno,createClient,fetch);
const request=(body,auth=true)=>handler(new Request("https://example.invalid",{method:'POST',headers:auth?{Authorization:"Bearer operator"}:{},body:JSON.stringify(body)}));
const reaction={action:'reaction',conversationId:'conv',messageId:'message',emoji:'👍',to:'invalid',sessionId:'wrong'};
assert.equal((await request(reaction,false)).status,401);
assert.equal((await request(reaction)).status,403);granted=true;
assert.equal((await request({...reaction,groupId:'group'})).status,400);
assert.equal((await request({...reaction,messageId:''})).status,400);
assert.equal((await request({action:'group-text',groupId:'g',text:' '})).status,400);
env.WHATSAPP_CONNECTOR_URL='https://example.invalid';
assert.equal((await request(reaction)).status,503);delete env.WHATSAPP_CONNECTOR_URL;
assert.equal(calls,0);
assert.deepEqual(await (await request(reaction)).json(),{ok:true,recorded:true});
assert.equal(nonceAction,'/v1/reaction');
assert.deepEqual(remote,{url:url+'/v1/reaction',payload:{conversationId:'conv',groupId:'',messageId:'message',emoji:'👍'},redirect:'error'});
assert.equal((await request({action:'group-text',groupId:'g',text:' texto ',to:'invalid'})).status,200);
assert.equal(nonceAction,'/v1/group-text');
assert.deepEqual(remote.payload,{groupId:'g',text:'texto'});
mode='refused';assert.equal((await request(reaction)).status,409);assert.equal(calls,3);
mode='timeout';assert.equal((await request(reaction)).status,502);assert.equal(calls,4);
console.log('17 verificações do handler Edge concluídas em memória, sem tráfego externo.');

{
const {runAction}=await import('../supabase/functions/_shared/salesbot-steps.ts');

const block={id:'step',type:'reaction',config:{emoji:'👍'}};
let status='connected',hasMessage=true,answer=true,calls=0,ambiguous=false;
const db={from(name){
 const filters={},orders=[];
 const query={select(){return this},eq(k,v){filters[k]=v;return this},order(key,o){orders.push(key);return this},
 limit(n){
  if(name==='inbox_conversations'){
   assert.equal(filters.lead_id,'lead');assert.equal(filters.channel,'whatsapp');assert.equal(filters.provider,'whatsapp_web');
   const row={id:'chat',lead_id:'lead',channel_account_id:'origin'};
   return {data:ambiguous?[row,row]:[row]};
  }
  assert.equal(n,1);return this
 },
 single(){assert.equal(name,'inbox_channel_accounts');assert.equal(filters.id,'origin');return {data:{status,last_heartbeat_at:new Date().toISOString()}}},
 maybeSingle(){
 assert.equal(name,'inbox_messages');assert.deepEqual(filters,{conversation_id:'chat',direction:'inbound',delivery_status:'received',provider:'whatsapp_web'});
 assert.deepEqual(orders,['provider_timestamp','created_at','id']);return {data:hasMessage?{id:'latest',external_message_id:'external'}:null}
 }};
 return query;
},functions:{async invoke(fn,{body}){calls++;assert.equal(fn,'whatsapp-transport');assert.deepEqual(body,{action:'reaction',conversationId:'chat',messageId:'latest',emoji:'👍'});return {data:{ok:true,recorded:answer}}}}};
const action=(b=block)=>runAction(db,b,'execution','lead','chat');
assert.equal((await action({...block,config:{emoji:'texto'}})).status,'rejected');
ambiguous=true;assert.equal((await action()).status,'not_configured');ambiguous=false;
status='degraded';assert.equal((await action()).status,'not_configured');status='connected';
hasMessage=false;assert.equal((await action()).status,'not_configured');hasMessage=true;assert.equal(calls,0);
assert.equal((await action()).status,'accepted');assert.equal(calls,1);
answer=false;assert.equal((await action()).status,'rejected');assert.equal(calls,2);
console.log('Salesbot • 6 cenários de reação, com origem e conversa isoladas.');

}
