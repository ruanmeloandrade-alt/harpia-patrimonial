/** Runs the actual Edge HTTP handlers against an isolated persistence adapter. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),esbuild=require('esbuild');
const shared=esbuild.transformSync(fs.readFileSync('supabase/functions/_shared/salesbot-flow.ts','utf8'),{loader:'ts',format:'cjs'}).code;
const m={exports:{}};new Function('module','exports',shared)(m,m.exports);
const steps=require('../supabase/functions/_shared/salesbot-steps.ts');
let canSend=false,ack=true,sends=0,chatBound=false,reply=null;
const savedMessages=[];
const clone=x=>JSON.parse(JSON.stringify(x));
const rows=new Map(),tasks=[],outbox=[];
const botKey='harpia:f05:salesbots',execKey='harpia:f05:salesbot-executions';
rows.set(execKey,{value:[],revision:0});
let permissions=['salesbot.manage','inbox.manage'],role='internal',calls=0;
const db={auth:{getUser:async()=>({data:{user:{id:'actor'}}})},functions:{invoke:async(name,{body})=>{
  assert.equal(name,'whatsapp-transport');assert.equal(body.conversationId,'chat');
  sends++;return ack?{data:{ok:true,externalMessageId:'verified-'+sends}}:{data:{ok:false}}
}},rpc:async(name,args)=>{
  if(name==='admin_validate_f05_scheduler_token')return{data:true,error:null};
  if(name==='admin_apply_crm_automation_action'){tasks.push(args.p_config.title);return{data:{},error:null};}
  throw Error('Unexpected RPC '+name);
},from(table){let op='select',payload,filters={};const q={
  in(){return q},gt(k,v){filters.after=v;return q},order(){return q},limit(){return q},select(){return q},eq(k,v){filters[k]=v;return q},update(p){op='update';payload=p;return q},insert(p){op='insert';payload=p;return q},
  maybeSingle(){return execute()},single(){return execute()},then(a,b){return execute().then(a,b)}
};async function execute(){
  if(table==='f05_shared_storage'){
    const row=rows.get(filters.storage_key);
    if(!row)return{data:null,error:null};
    if(op==='update'){
      if(filters.revision!==undefined&&row.revision!==filters.revision)return{data:null,error:null};
      Object.assign(row,clone(payload));
    }
    return{data:clone(row),error:null};
  }
  if(table==='user_profiles')return{data:{account_type:role,is_active:true}};
  if(table==='current_user_permissions')return{data:permissions.map(permission_key=>({permission_key}))};
  if(table==='crm_leads')return{data:{stage_id:'qa-stage'}};
  if(table==='crm_lead_tags'||table==='crm_lead_custom_field_values')return{data:[]};
  if(table==='inbox_conversations'){
    if(op==='update')return {data:{id:'chat'}};
    if(filters.id==='wrong')return {error:Error('different thread')};
    const match=chatBound&&filters.lead_id==='qa-lead'&&(!filters.id||filters.id==='chat');
    return {data:match?[{id:'chat',lead_id:'qa-lead',channel_account_id:'qa-wa'}]:[]};
  }
  if(table==='inbox_channel_accounts')return {data:{status:canSend?'connected':'disconnected',last_heartbeat_at:new Date().toISOString()}};
  if(table==='inbox_messages'){
    if(op==='insert'){
      if(savedMessages.find(m=>m.id===payload.id))return {error:Error('duplicate')};
      savedMessages.push(payload);return{data:payload};
    }
    if(op==='update'){
      const msg=savedMessages.find(m=>m.id===filters.id);Object.assign(msg,payload);return{data:msg}
    }
    return {data:reply&&filters.conversation_id==='chat'&&filters.direction==='inbound'&&reply.created_at>filters.after?[reply]:[]}
  }
  if(table==='platform_module_state')return{data:{state:{leads:[]}},error:null};
  if(table==='automation_event_outbox'&&op==='insert'){outbox.push(payload);return{data:null,error:null};}
  throw Error('Unexpected query '+table+' '+op);
}return q;}};
function handler(slug){let serve;
  let source=fs.readFileSync(`supabase/functions/${slug}/index.ts`,'utf8');
  source=source.replace(/import \{ createClient \} from [^;]+;/,'const createClient=globalThis.qaCreateClient;');
  source=source.replace(/import \{ salesBotNextBlock, salesBotConditionRoute \} from [^;]+;/,'const {salesBotNextBlock,salesBotConditionRoute}=globalThis.qaFlow;');
  source=source.replace(/import \{ type ReplyWait, (.+?) \} from [^;]+;/,'const {$1}=globalThis.qaSteps;');
  const js=esbuild.transformSync(source,{loader:'ts',format:'cjs'}).code;
  vm.runInNewContext(js,{Deno:{env:{get:key=>key==='SUPABASE_URL'?'https://desxomqvtjaymwwxivwq.supabase.co':key==='SUPABASE_SERVICE_ROLE_KEY'?'qa-key':key==='SUPABASE_ANON_KEY'?'qa-public':undefined},serve:fn=>serve=fn},qaSteps:steps,qaCreateClient:()=>db,qaFlow:m.exports,Response,Request,Headers,crypto:globalThis.crypto,console,Date,AbortSignal,fetch:async(url,opts)=>{if(slug!=='inbox-runtime-action'||!url.endsWith('/functions/v1/f05-runtime-worker'))throw Error('Network prohibited');calls++;return runtime(request(JSON.parse(opts.body),opts.headers))},module:{exports:{}},exports:{}});
  return serve;
}
const runtime=handler('f05-runtime-worker'),delay=handler('f05-delay-worker');
const request=(body,headers={Authorization:'Bearer qa-key'})=>new Request('https://qa.invalid',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const make=(id,type,nextBlockId,config={})=>({id,type,nextBlockId,config});
let n=0;const check=(name,fn)=>{fn();n++;console.log('PASS',name)};
async function main(){
  const blocked=await runtime(request({action:'start_salesbot',botId:'qa'},{}));
  check('runtime requires server authorization',()=>assert.equal(blocked.status,401));
  const blocks=[make('start','trigger','delay',{event:'manual'}),make('trap','create_task',null,{title:'TRAP'}),make('delay','delay','condition',{duration:'1h',pauseMode:'timer'}),{...make('condition','condition',null,{logic:'any',rules:[{id:'buy',field:'message',operator:'contains',value:'comprar'},{id:'rent',field:'message',operator:'contains',value:'alugar'}]}),routes:{buy:'buy',rent:'rent'},falseNextBlockId:'end'},make('buy','create_task',null,{title:'buy'}),make('rent','create_task',null,{title:'rent'}),make('end','finish',null)];
  rows.set(botKey,{value:[{id:'qa',status:'active',blocks}],revision:0});
  const started=await (await runtime(request({action:'start_salesbot',botId:'qa',leadId:'qa-lead',context:{message:'alugar'}}))).json();
  check('actual runtime schedules timer',()=>assert.equal(started.data?.runtimeStatus,'paused'));
  check('actual runtime skips disconnected array entry',()=>assert.deepEqual(tasks,[]));
  const execution=rows.get(execKey).value[0];
  check('actual runtime persisted correct pause block',()=>assert.equal(execution.currentBlockId,'delay'));
  await delay(request({}, {'x-f05-scheduler-token':'qa-token'}));
  check('actual scheduler does not resume early',()=>assert.deepEqual(tasks,[]));
  execution.resumeAt=new Date(Date.now()-1000).toISOString();
  const resumed=await delay(request({}, {'x-f05-scheduler-token':'qa-token'}));
  assert.equal(resumed.status,200);
  check('actual scheduler follows graph and second OU output',()=>assert.deepEqual(tasks,['rent']));
  check('actual scheduler finishes persisted execution',()=>assert.equal(rows.get(execKey).value[0].status,'completed'));
  await delay(request({}, {'x-f05-scheduler-token':'qa-token'}));
  check('actual scheduler does not replay finished execution',()=>assert.deepEqual(tasks,['rent']));
  await runtime(request({action:'start_salesbot',botId:'qa',leadId:'qa-lead',context:{message:'alugar'}}));
  const paused=await(await runtime(request({action:'pause_salesbot',leadId:'qa-lead'}))).json();
  check('manual server pause also cancels timed waits',()=>assert.equal(paused.data.affected,1));
  check('manual server pause clears scheduler deadline',()=>assert.equal(rows.get(execKey).value[0].resumeAt,undefined));
  rows.set(botKey,{value:[{id:'qa',status:'active',blocks:[make('start','trigger','wait',{event:'manual'}),make('wait','delay','after',{pauseMode:'customer_reply',duration:'1m'}),make('after','create_task',null,{title:'incorrect'})]}],revision:0});
  await runtime(request({action:'start_salesbot',botId:'qa',leadId:'qa-lead'}));
  check('server event pause cannot become an accidental timer',()=>assert.equal(rows.get(execKey).value[0].resumeAt,undefined));
  check('server event pause holds the downstream action',()=>assert.deepEqual(tasks,['rent']));
  const tick=()=>delay(request({}, {'x-f05-scheduler-token':'qa-token'}));
  const start=async(program,extra={})=>{
    rows.set(botKey,{value:[{id:'qa',status:'active',blocks:[make('entry','trigger','first',{event:'manual'}),...program]}],revision:0});
    return await(await runtime(request({action:'start_salesbot',botId:'qa',leadId:'qa-lead',conversationId:'chat',...extra}))).json();
  };
  const ask={...make('first','message',null,{message:'Escolha',buttons:[{id:'a',label:'A'},{id:'b',label:'B'}]}),routes:{a:'wrong',b:'valid'}};
  const program=[ask,make('wrong','create_task',null,{title:'wrong'}),{...make('valid','validation','visit',{validationType:'igual-lista',value:'B\n2'}),falseNextBlockId:'wrong'},make('visit','action',null,{actionType:'create_task',title:'visit'})];
  chatBound=true;
  const off=await start(program);
  check('offline causes no delivery or downstream work',()=>{assert.equal(off.status,'not_configured');assert.equal(sends,0)});
  canSend=true;
  await start(program,{conversationId:'foreign'});
  check('unrelated thread rejected before sending',()=>assert.equal(sends,0));
  const run=await start(program);
  check('button prompt acknowledged and waiting',()=>{assert.equal(run.data.runtimeStatus,'paused');assert.equal(sends,1);assert.equal(savedMessages[0].delivery_status,'sent')});
  reply={id:'old',created_at:'2020-01-01',text_content:'B'};
  await tick();
  check('older reply ignored',()=>assert.deepEqual(tasks,['rent']));
  reply={id:'other',created_at:'2099-01-01',text_content:'x'};
  await tick();
  check('unknown choice leaves flow paused',()=>assert.deepEqual(tasks,['rent']));
  reply={id:'fresh',created_at:'2099-01-02',text_content:'2'};
  await tick();await tick();
  check('button by number runs selected branch + validation + nested action once',()=>{assert.deepEqual(tasks,['rent','visit']);assert.equal(sends,1)});
  reply=null;
  await start([make('first','delay','after',{pauseMode:'customer_reply'}),make('after','internal_comment',null,{text:'nota'})]);
  await tick();
  check('reply wait holds internal note',()=>assert.equal(savedMessages.length,1));
  reply={id:'new',created_at:'2099-01-03',text_content:'retorno'};
  await tick();
  check('reply resumes internal note without transport',()=>{assert.equal(savedMessages[1].type,'internal_note');assert.equal(sends,1)});
  ack=false;
  const failed=await start(program);await tick();
  check('unconfirmed delivery stops with no retry',()=>{assert.equal(failed.status,'rejected');assert.equal(sends,2);assert.equal(savedMessages[2].delivery_status,'pending')});
  const keyed={action:'start_salesbot',botId:'qa',leadId:'qa-lead',conversationId:'chat',dispatchKey:'event-1'};
  const before=sends;
  const first=await(await runtime(request(keyed))).json();
  const replay=await(await runtime(request(keyed))).json();
  check('lost acknowledgement during event retry never sends a second message',()=>{
    assert.equal(first.status,'rejected');assert.equal(replay.status,'rejected');assert.equal(replay.data.replayed,true);
    assert.equal(first.executionId,replay.executionId);assert.equal(sends,before+1)
  });
  const delivered=[make('first','action',null,{actionType:'create_task',title:'single'})];
  const repeat={...keyed,dispatchKey:'event-2'};
  const initial=await start(delivered,repeat);
  const second=await(await runtime(request(repeat))).json();
  check('successful event retry returns the original execution without repeating its action',()=>{
    assert.equal(initial.status,'accepted');assert.equal(second.status,'accepted');assert.equal(initial.executionId,second.executionId);
    assert.equal(tasks.filter(t=>t==='single').length,1);
  });
  const distribution=[{...make('first','distribution',null,{options:[{id:'a'},{id:'b'}]}),routes:{a:'one',b:'two'}},make('one','create_task',null,{title:'one'}),make('two','create_task',null,{title:'two'})];
  await start(distribution);
  await runtime(request({action:'start_salesbot',botId:'qa',leadId:'qa-lead'}));
  check('distribution advances with revision',()=>assert.deepEqual(tasks.slice(-2),['one','two']));
  const calendar={regional:{timezone:'America/Sao_Paulo'},crm:{businessHours:{monday:{enabled:true,start:'09:00',end:'17:00'}}}};
  check('business hours respect workspace zone and closing time',()=>{assert.equal(steps.inBusinessHours(calendar,new Date('2026-12-28T12:00Z')),true);assert.equal(steps.inBusinessHours(calendar,new Date('2026-12-28T20:00Z')),false)});
  const gate=handler('inbox-runtime-action');
  const input={action:'start_salesbot',leadId:'qa-lead',conversationId:'chat',id:'qa'};
  role='client';
  const unauthorized=await gate(request(input));
  check('client cannot start bot',()=>assert.equal(unauthorized.status,403));
  role='internal';permissions=['inbox.manage'];
  const forbidden=await gate(request(input));
  check('inbox alone does not grant salesbot execution',()=>assert.equal(forbidden.status,403));
  permissions.push('salesbot.manage');
  const unrelated=await gate(request({...input,conversationId:'wrong'}));
  check('invalid thread refused by gateway',()=>{assert.equal(unrelated.status,403);assert.equal(calls,0)});
  rows.set(botKey,{value:[{id:'qa',status:'active',blocks:[make('start','trigger','wait',{event:'manual'}),make('wait','delay','end',{pauseMode:'customer_reply'}),make('end','finish',null)]}],revision:0});
  const admitted=await(await gate(request(input))).json();
  check('authorized inbox routes to isolated server',()=>{assert.equal(admitted.status,'accepted');assert.equal(calls,1)});
  const duplicate=await(await gate(request(input))).json();
  check('active conversation cannot be started twice',()=>assert.equal(duplicate.status,'rejected'));
  const stopped=await(await gate(request({...input,action:'pause_salesbot'}))).json();
  check('operator pause releases pending wait',()=>{assert.equal(stopped.data.affected,1);assert.equal(rows.get(execKey).value[0].resumeAt,undefined)});
  console.log(JSON.stringify({tests:n,mode:'actual Edge handlers, isolated database adapter; no production network or account changes'}));
}
main().catch(e=>{console.error(e);process.exitCode=1});
