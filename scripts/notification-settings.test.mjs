import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const source=readFileSync('src/features/settings/user-preferences-service.ts','utf8')
 .replace(/^import .*?;/,'const requireSupabase=()=>globalThis.preferenceStore;');
const api=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
function fixture() {
 const rows=new Map(),writes=[];
 globalThis.preferenceStore={from(table){
   assert.equal(table,'user_preferences');
   let key='',patch;
   return {select(){return this},eq(field,id){assert.equal(field,'user_id');key=id;return this},
    maybeSingle(){return {data:rows.get(key)||null}},
    upsert(value,options){
     assert.equal(options.onConflict,'user_id');assert.equal(options.defaultToNull,false);
     writes.push(value);key=value.user_id;patch=value;return this
    },
    single(){const result={...api.DEFAULT_USER_PREFERENCES,...rows.get(key),...patch};rows.set(key,result);return {data:result}},
   };
 }};
 return {rows,writes};
}
test('Primeiro acesso simultâneo carrega os padrões sem gravar três vezes',async()=>{
 const {writes}=fixture();
 for(const row of await Promise.all(Array.from({length:3},()=>api.getUserPreferences('one')))){
  assert.equal(row.popup_notifications,true);assert.equal(row.browser_notifications,false);
 }
 assert.equal(writes.length,0);
});
test('Salvar notificações e aparência em paralelo mantém as duas preferências',async()=>{
 const {rows,writes}=fixture();
 await Promise.all([api.updateUserPreferences('one',{sound_notifications:false}),api.updateUserPreferences('one',{theme:'dark'})]);
 assert.equal(rows.get('one').sound_notifications,false);assert.equal(rows.get('one').theme,'dark');
 assert.equal(Object.hasOwn(writes[1],'sound_notifications'),false);assert.equal(Object.hasOwn(writes[0],'theme'),false);
});
test('Preferências e destinatário ficam vinculados ao usuário da operação',async()=>{
 const {rows}=fixture();
 await api.updateUserPreferences('one',{user_id:'two',notify_new_message:false});
 assert.equal(rows.has('two'),false);assert.equal(rows.get('one').notify_new_message,false);
 assert.equal((await api.getUserPreferences('two')).notify_new_message,true);
});
