// Standalone, zero-network test. Runs the deployed handler sources with isolated
// Auth identities and the real PostgreSQL profile trigger and CRM ingestion code.
const { PGlite } = require('@electric-sql/pglite');
const { readFileSync } = require('node:fs');
const { stripTypeScriptTypes } = require('node:module');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const read = path => readFileSync(path,'utf8');
const migration = read('supabase/migrations/20261230173800_harpia_client_signup.sql');
const rollback = read('supabase/rollback/20261230173800_harpia_client_signup.sql');
const profile = read('supabase/schema/core_auth.sql').match(/create or replace function private\.handle_new_auth_user\(\)[\s\S]*?execute function private\.handle_new_auth_user\(\);/i)[0];
const ingest = read('supabase/migrations/20261017230346_owner_property_registration_notes.sql');
const fixture = [
  'create schema auth; create schema private; create role anon; create role authenticated; create role service_role;',
  'create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, email_confirmed_at timestamptz, banned_until timestamptz, deleted_at timestamptz);',
  "create type public.account_type as enum ('client','internal');",
  'create table user_profiles(id uuid primary key references auth.users, full_name text not null, whatsapp text, account_type account_type not null, is_active boolean not null);',
  'create table crm_pipelines(id text primary key, active bool, created_at timestamptz);',
  'create table crm_pipeline_stages(id text primary key, pipeline_id text, position int, created_at timestamptz);',
  'create table crm_leads(id text primary key, name text, email text, whatsapp text, source text, source_action text, source_page text, source_occurred_at timestamptz, source_metadata jsonb, interest_type text, interest_reference_id text, interest_label text, pipeline_id text, stage_id text, notes text, last_interaction_at timestamptz, created_at timestamptz, updated_at timestamptz);',
  'create table crm_history(id text primary key, lead_id text, type text, description text, metadata jsonb, created_at timestamptz);',
  'create table platform_module_state(module text primary key, state jsonb, revision bigint, updated_at timestamptz, updated_by uuid);',
  "insert into crm_pipelines values ('inbound',true,now()); insert into crm_pipeline_stages values ('new','inbound',1,now());",
  "insert into platform_module_state values ('crm','{}',0,now(),null);",
  "select set_config('request.jwt.claims','{\"role\":\"service_role\"}',false);",
].join('\n');

function handler(path, createClient) {
  const source = read(path).replace(/^import \{ createClient \} from [^\n]+/m,'');
  let serve;
  const Deno = { serve: f => {serve=f;}, env: { get: key => ({
    SUPABASE_URL:'https://fixture.invalid', SUPABASE_ANON_KEY:'local-public', SUPABASE_SERVICE_ROLE_KEY:'local-server',
  })[key] } };
  vm.runInNewContext(stripTypeScriptTypes(source), { Deno, createClient, Request, Response, console });
  return (bearer, body={}, sync=true) => serve(new Request('https://fixture.invalid/',{
    method:'POST', body:JSON.stringify(body),
    headers:{...(bearer ? { Authorization:'Bearer '+bearer } : {}),...(sync ? {'x-harpia-signup':'sync'} : {})},
  }));
}

async function run(){
  const db = new PGlite();
  const rows = async (sql,args=[]) => (await db.query(sql,args)).rows;
  const one = async (...args) => (await rows(...args))[0];
  const uid = n => '00000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const enroll = (n,confirmed=false) => rows(
    'insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,$2,$3::jsonb,case when $4::bool then now() end)',
    [uid(n),'cliente'+n+'@example.invalid',JSON.stringify({full_name:'Pessoa '+n,whatsapp:'+1 202 555 0100',account_type:'internal'}),confirmed]);
  const sync = async n => (await one('select public.sync_harpia_client_signup($1) result',[uid(n)])).result;
  await db.exec(fixture);
  await db.exec(profile);
  await db.exec(ingest);
  await enroll(1,true);
  await db.exec(migration);
  assert.equal((await sync(1)).state,'existing');
  assert.equal((await rows('select * from private.harpia_client_signup')).length,0);
  for(const role of ['anon','authenticated']){
    assert.equal((await one("select has_function_privilege($1,'public.sync_harpia_client_signup(uuid)','execute') as ok",[role])).ok,false);
    assert.equal((await one("select has_table_privilege($1,'private.harpia_client_signup','select') as ok",[role])).ok,false);
  }
  assert.equal((await one("select has_function_privilege('service_role','public.sync_harpia_client_signup(uuid)','execute') as ok")).ok,true);
  await enroll(2);
  assert.equal((await one('select account_type from user_profiles where id=$1',[uid(2)])).account_type,'client');
  assert.equal((await sync(2)).state,'confirm');
  assert.equal((await rows('select * from crm_leads')).length,0);
  assert.equal((await rows('select * from crm_history')).length,0);
  await enroll(3,true);
  await enroll(4,true);
  await enroll(5,true);
  await rows("update user_profiles set account_type='internal' where id=$1",[uid(4)]);
  await rows('update user_profiles set is_active=false where id=$1',[uid(5)]);
  for(const n of [4,5,6]) await assert.rejects(sync(n),/inactive or invalid/);

  const auth = { first:2, other:3, team:4, inactive:5 };
  let calls=0;
  const createClient = (url,key,options)=>{
    const actor = auth[options?.global?.headers.Authorization?.slice(7)];
    if(key==='local-public')return {
      auth:{getUser:async()=>({data:{user:actor?{id:uid(actor)}:null},error:actor?null:true})},
      from:table=>({select:()=>({eq:(field,id)=>({maybeSingle:async()=>({data:await one('select * from user_profiles where id=$1',[id])})})})}),
    };
    assert.equal(key,'local-server');
    return {
      rpc:async (method,args)=>{
        calls++;
        assert.equal(method,'sync_harpia_client_signup');
        assert.deepEqual(Object.keys(args),['p_client_id']);
        return { data:(await one('select public.sync_harpia_client_signup($1) result',[args.p_client_id])).result };
      },
      from:table=>{
        // Only the test database is reachable. Exercise the full portal response too.
        const q={filters:[],single:false,select(){return this},eq(k,v){this.filters.push([k,v]);return this},
          contains(k,v){this.filters.push([k,v]);return this},in(k,v){this.filters.push([k,v]);return this},
          limit(){return this},order(){return this},maybeSingle(){this.single=true;return this},
          async then(resolve,reject){
            try{
              const records=['crm_leads','crm_history','platform_module_state','crm_pipelines','crm_pipeline_stages'].includes(table)
                ? await rows('select * from '+table) : [];
              const filtered=records.filter(row=>this.filters.every(([k,v])=>Array.isArray(v)?v.includes(row[k]):
                typeof v==='object'?row[k].clientId===v.clientId:row[k]===v));
              resolve({data:this.single?filtered[0]||null:filtered,error:null});
            }catch(e){reject(e)}
          }};
        return q;
      },
    };
  };
  const portal=handler('supabase/functions/client-area-data/index.ts',createClient);
  const form=handler('supabase/functions/public-lead-ingest/index.ts',createClient);
  const spoof={action:'account_created',contact:{name:'Contato alheio',whatsapp:'+10000000000'},metadata:{clientId:uid(3)}};
  assert.equal((await form('',spoof)).status,409);
  assert.equal((await form('first',spoof)).status,409);
  assert.equal((await portal('invalid')).status,401);
  for(const token of ['team','inactive']) assert.equal((await portal(token)).status,403);
  assert.equal(calls,0);
  assert.equal((await portal('first',spoof)).status,403);
  await rows('update auth.users set email_confirmed_at=now() where id=$1',[uid(2)]);
  // Failure after INSERT must roll back the CRM, history, legacy state and receipt.
  await db.exec('alter table crm_history add constraint simulate_failure check (false)');
  const failure=await portal('first',spoof);
  assert.equal(failure.status,503);
  assert.match((await failure.json()).message,/sem criar outra conta/);
  assert.equal((await rows('select * from crm_leads')).length,0);
  assert.equal((await one('select lead_id from private.harpia_client_signup where client_id=$1',[uid(2)])).lead_id,null);
  await db.exec('alter table crm_history drop constraint simulate_failure');
  const results=await Promise.all([portal('first',spoof),portal('first'),portal('first')]);
  for(const result of results)assert.equal((await result.json()).state,'linked');
  const lead=await one('select * from crm_leads');
  assert.equal(lead.source_metadata.clientId,uid(2));
  assert.equal(lead.email,'cliente2@example.invalid');
  assert.equal(lead.name,'Pessoa 2');
  assert.equal(lead.stage_id,'new');
  assert.equal(lead.source_action,'account_created');
  assert.equal((await sync(2)).created,false);
  assert.equal((await sync(2)).leadId,lead.id);
  assert.equal((await rows('select * from crm_history')).length,1);
  const legacy=(await one("select state from platform_module_state where module='crm'")).state;
  assert.equal(legacy.leads.length,1);
  assert.equal(legacy.leads[0].sourceMetadata.clientId,uid(2));
  assert.equal(legacy.history.length,1);
  const second=await sync(3);
  assert.equal(second.created,true);
  assert.notEqual(second.leadId,lead.id);
  const other=await one('select * from crm_leads where id=$1',[second.leadId]);
  assert.equal(other.whatsapp,lead.whatsapp);
  assert.equal(other.source_metadata.clientId,uid(3));
  const view=await (await portal('first',spoof,false)).json();
  assert.equal(view.data.processes.length,1);
  assert.equal(view.data.processes[0].id,lead.id);
  assert.equal(view.data.history.length,1);
  assert.equal(JSON.stringify(view).includes(second.leadId),false);
  await db.exec(rollback);
  assert.equal((await one("select to_regprocedure('public.sync_harpia_client_signup(uuid)') as f")).f,null);
  assert.equal((await rows('select * from crm_leads')).length,2);
  await db.exec(migration);
  assert.equal((await sync(2)).leadId,lead.id);
  assert.equal((await rows('select * from crm_history')).length,2);
  assert.equal((await rows('select * from user_profiles')).length,5);
  await db.close();
  console.log('Cadastro Hárpia OK · perfis, confirmação, autorização, falha atômica, retries, telefone compartilhado, isolamento do portal e rollback.');
}
run().catch(error=>{console.error(error.message,error.stack);process.exitCode=1});
