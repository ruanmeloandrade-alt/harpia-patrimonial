const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict'),fs=require('node:fs');
const sql=fs.readFileSync(process.argv[2],'utf8');
async function run(){
 const pg=new PGlite();
 await pg.exec(`create schema private;create schema auth;create role anon;create role authenticated;create role service_role bypassrls;
 create table inbox_channel_accounts(id uuid primary key);
 create table inbox_conversations(id text primary key);
 create table user_profiles(id uuid primary key,account_type text,is_active boolean);
 grant select on inbox_conversations,user_profiles to authenticated;
 grant select(id) on inbox_channel_accounts to service_role;
 grant usage on schema private,auth to authenticated;
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
 create function private.user_has_permission(uuid,text) returns boolean language sql as $$ select $1='00000000-0000-0000-0000-000000000001' $$;
 insert into user_profiles values('00000000-0000-0000-0000-000000000001','internal',true),('00000000-0000-0000-0000-000000000002','client',true);
 insert into inbox_channel_accounts values('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004');`);
 await pg.exec(sql);
 await pg.exec(`set role service_role;insert into harpia_wa_groups(account_id,remote_jid) select id,'12345@g.us' from inbox_channel_accounts;
 insert into harpia_wa_history(group_id,external_id,mine,kind,body,sent_at)
 select id,'one',false,'text','demo','2026-01-02' from harpia_wa_groups;
 insert into harpia_wa_history(group_id,external_id,mine,kind,body,sent_at)
 select id,'two',false,'text','older','2026-01-01' from harpia_wa_groups;
 insert into harpia_wa_history(group_id,external_id,mine,kind,body,sent_at)
 select id,'two',false,'text','duplicada','2026-02-01' from harpia_wa_groups on conflict(group_id,external_id) do nothing;`);
 const count=async f=>(await pg.query('select count(*)::int c from '+f)).rows[0].c;
 assert.equal(await count('harpia_wa_history'),4);
 assert.equal(await count("harpia_wa_groups where last_at='2026-01-02'"),2);
 const react=(emoji,day)=>pg.query("insert into harpia_wa_reactions(group_id,external_id,actor_ref,mine,emoji,reacted_at) select id,'one','mine',true,$1,$2 from harpia_wa_groups on conflict (conversation_id,group_id,external_id,actor_ref) do update set emoji=excluded.emoji,reacted_at=excluded.reacted_at",[emoji,'2026-01-0'+day]);
 await react('😀',1);await react('👍',2);await react('',3);await react('😀',1);
 assert.equal(await count('harpia_wa_reactions'),2);assert.equal(await count("harpia_wa_reactions where emoji<>''"),0);
 await pg.exec("set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001'");
 for(let [f,n] of [['harpia_wa_groups',2],['harpia_wa_history',4],['harpia_wa_reactions',2]])assert.equal((await pg.query('select id from '+f)).rows.length,n);
 await assert.rejects(pg.query('select remote_jid from harpia_wa_groups'));await assert.rejects(pg.query('select author_ref from harpia_wa_history'));await assert.rejects(pg.query("update harpia_wa_history set body='x'"));
 await pg.exec("set test.uid='00000000-0000-0000-0000-000000000002'");
 for(let f of ['harpia_wa_groups','harpia_wa_history','harpia_wa_reactions'])assert.equal((await pg.query('select id from '+f)).rows.length,0);
 await pg.exec('set role anon');await assert.rejects(pg.query('select body from harpia_wa_history'));
 await pg.close();console.log('PASS 14 verificações PostgreSQL isolado: histórico por conta, repetição, tombstone, colunas privadas, RLS e operações recusadas.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
