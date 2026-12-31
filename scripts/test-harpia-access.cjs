// Synthetic, in-memory PostgreSQL. No external requests or production identities.
const {PGlite}=require('@electric-sql/pglite');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const read=p=>readFileSync(p,'utf8');
const auth=read('supabase/schema/core_auth.sql');
const migration=read('supabase/migrations/20261231003900_harpia_tutorial_access.sql');
const rollback=read('supabase/rollback/20261231003900_harpia_tutorial_access.sql');
const makeUser=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

async function run(){
  const db=new PGlite();
  const rows=async(sql,params=[])=> (await db.query(sql,params)).rows;
  const login=n=>rows("select set_config('fixture.identity',$1,false)",[makeUser(n)]);
  const keys=async()=> (await rows('select permission_key from current_user_permissions order by 1')).map(r=>r.permission_key);
  await db.exec([
    'create schema private; create schema auth;',
    'create role anon; create role authenticated; create role service_role;',
    'grant usage on schema private, auth to authenticated;',
    "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('fixture.identity',true),'')::uuid $$;",
    "create type public.permission_effect as enum ('allow','deny');",
    'create table user_profiles(id uuid primary key,account_type text,is_active boolean);',
    'create table permission_groups(id uuid primary key,is_active boolean);',
    'create table user_group_memberships(user_id uuid,group_id uuid);',
    'create table permissions(id int primary key,key text);',
    'create table group_permissions(group_id uuid,permission_id int,effect permission_effect);',
    'create table user_permission_overrides(user_id uuid,permission_id int,effect permission_effect);',
    auth.match(/create or replace function private.user_has_permission[\s\S]*?\$\$;/i)[0],
    auth.match(/create or replace view public.current_user_permissions[\s\S]*?;/i)[0],
    'grant select on all tables in schema public to authenticated;',
    read('supabase/migrations/20261229065145_harpia_tutoriais.sql'),
    "insert into permission_groups values(gen_random_uuid(),true);",
    "insert into permissions values(1,'settings.manage'),(2,'crm.view'),(3,'crm.manage'),(4,'tutorials.manage');",
    "insert into group_permissions select g.id,p.id,'allow' from permission_groups g cross join permissions p;",
  ].join('\n'));
  for(let n=1;n<=4;n++){
    await rows("insert into user_profiles values ($1,$2,$3)",[makeUser(n),n===4?'client':'internal',n!==3]);
    await rows("insert into user_group_memberships select $1,id from permission_groups",[makeUser(n)]);
  }
  await db.exec(migration);
  await rows("insert into private.harpia_superadmin(user_id) values ($1)",[makeUser(1)]);
  await assert.rejects(rows("insert into private.harpia_superadmin(user_id) values ($1)",[makeUser(2)]),/duplicate key/);
  await db.exec('set role authenticated');
  await login(1);
  assert.deepEqual(await keys(),['crm.manage','crm.view','settings.manage','tutorials.manage']);
  const insertModule="insert into harpia_tutorial_modules(title,position) values ('Aula',1) returning id";
  const moduleId=(await rows(insertModule))[0].id;
  const insertLesson="insert into harpia_tutorial_lessons(module_id,title,video_id,position) values ($1,'Passo','abcdefghijk',1) returning id";
  await rows(insertLesson,[moduleId]);
  for(const name of ['modules','lessons']){
    assert.equal((await rows("update harpia_tutorial_"+name+" set title='Salvo' returning id")).length,1);
  }
  await login(2);
  assert.deepEqual(await keys(),['crm.manage','crm.view','settings.manage']);
  await assert.rejects(rows(insertModule),/row-level security/);
  await assert.rejects(rows(insertLesson,[moduleId]),/row-level security/);
  await assert.rejects(rows('select * from private.harpia_superadmin'),/permission denied/);
  for(const name of ['modules','lessons']){
    assert.equal((await rows("update harpia_tutorial_"+name+" set archived=true returning id")).length,0);
    assert.equal((await rows("select title from harpia_tutorial_"+name))[0].title,'Salvo');
  }
  for(const n of [3,4]){
    await login(n);
    assert.deepEqual(await keys(),[]);
    assert.equal((await rows('select * from harpia_tutorial_lessons')).length,0);
    await assert.rejects(rows(insertModule),/row-level security/);
  }
  await db.exec('reset role');
  await db.exec(rollback);
  await db.exec(migration);
  await db.exec('set role authenticated');
  await login(1);
  assert.ok((await keys()).includes('tutorials.manage'));
  await login(2);
  assert.ok(!(await keys()).includes('tutorials.manage'));
  assert.equal((await rows('select * from harpia_tutorial_lessons')).length,1);
  await db.close();
  console.log('Acesso Hárpia OK · superadministrador, administrador, perfil inativo, cliente, RLS, reversão e reaplicação.');
}
run().catch(e=>{console.error(e.message,e.stack);process.exitCode=1});
