import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inboxFilePath} from '../src/features/inbox/inboxFilePath.ts';

const root='https://desxomqvtjaymwwxivwq.supabase.co/storage/v1/object/sign/inbox-media/';
test('Usa o objeto da Hárpia, sem reapresentar o link antigo',()=>{
 assert.equal(inboxFilePath({url:root+'2026/12/uma%20foto.webp?token=expired'}),'2026/12/uma foto.webp');
 assert.equal(inboxFilePath({storageBucket:'inbox-media',storagePath:'a/foto.jpg'}),'a/foto.jpg');
 assert.equal(inboxFilePath({url:root+'a/file',storageBucket:'outro'}),null);
});
test('Não usa anexos de outros projetos e caminhos inválidos',()=>{
 for(const url of ['https://example.org/photo.png',root.replace('inbox-media','other')+'x',root+'../another/a',root+'bad%ZZ','data:text/html,invalid']){
  assert.equal(inboxFilePath({url}),null);
 }
 for(const storagePath of ['/x','a//b','../x','a/%2e%2e/x','a?token=a','a/./b',''])assert.equal(inboxFilePath({storagePath}),null);
});
