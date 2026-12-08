import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../web/core.js';
import {mergeStates} from '../web/sync-model.js';
const memory=new Map();
globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
globalThis.window=new EventTarget();globalThis.location={hostname:'appassets.androidplatform.net'};
const base=initialState();base.tasks.push({id:'task',title:'Исходное дело',done:false});
const local=structuredClone(base);local.tasks[0].done=true;local.notes.push({id:'phone-note',title:'С телефона'});
let remote=structuredClone(base);remote.tasks[0].title='Уточнено помощником';remote.shopping.push({id:'server-buy',name:'С сервера'});
localStorage.setItem('rhythm.state.v1',JSON.stringify(local));localStorage.setItem('rhythm.connection.v1',JSON.stringify({url:'https://test.invalid',token:'test-token',base,version:1}));
let writes=0;
globalThis.fetch=async(url,options)=>{if(options.method==='POST'){writes++;const input=JSON.parse(options.body);remote=mergeStates(input.base,input.state,remote);}return {ok:true,status:200,json:async()=>({state:structuredClone(remote),serverVersion:2})};};
const store=await import('../web/state.js'),sync=await import('../web/sync.js');
test('client combines phone edits and assistant additions; real conflict preserves both and resolves only selected field',async()=>{
 await sync.synchronize();assert.equal(sync.connectionInfo().status,'Синхронизировано');assert.equal(writes,1);assert.equal(store.getState().tasks[0].done,true);assert.equal(store.getState().tasks[0].title,'Уточнено помощником');assert.equal(store.getState().notes[0].id,'phone-note');assert.equal(store.getState().shopping[0].id,'server-buy');
 store.mutate(s=>{s.tasks[0].title='Телефон';s.notes.push({id:'new-phone',title:'Не потерять'});});remote.tasks[0].title='Помощник';remote.transactions.push({id:'remote-expense',title:'Проезд',date:'2026-11-10',amount:83,direction:'expense'});
 await sync.synchronize();assert.equal(writes,1);assert.deepEqual(sync.syncConflict().paths,['tasks.task.title']);const saved=JSON.parse(await sync.syncRecovery());assert.equal(saved.local.tasks[0].title,'Телефон');assert.equal(saved.remote.tasks[0].title,'Помощник');assert.equal(store.getState().tasks[0].title,'Телефон');
 // No choice must never silently fall back to a server value.
 await assert.rejects(sync.resolveSyncConflict({}));assert.equal(writes,1);
 await sync.resolveSyncConflict({'tasks.task.title':'local'});assert.equal(writes,2);assert.equal(store.getState().tasks[0].title,'Телефон');assert.equal(store.getState().notes.length,2);assert.equal(store.getState().transactions[0].id,'remote-expense');assert.equal(remote.notes.length,2);assert.equal(sync.syncConflict(),null);assert.equal(JSON.parse(await sync.syncRecovery()).remote.tasks[0].title,'Помощник');
});
test('changed phone or server data invalidate an old conflict selection',async()=>{
 store.mutate(s=>s.tasks[0].title='Новая локальная');remote.tasks[0].title='Новая серверная';await sync.synchronize();const before=writes;remote.tasks[0].title='Ещё новее';await assert.rejects(sync.resolveSyncConflict({'tasks.task.title':'local'}),/сервере появились/);assert.equal(writes,before);assert.equal(store.getState().tasks[0].title,'Новая локальная');
 await sync.synchronize();store.mutate(s=>s.notes.push({id:'later',title:'Поздняя заметка'}));await assert.rejects(sync.resolveSyncConflict({'tasks.task.title':'local'}),/телефоне появились/);assert.equal(writes,before);assert.equal(store.getState().notes.at(-1).id,'later');
});

test('migrated Android installation keeps phone records and seeds the new server after login',async()=>{
 const key='rhythm.connection.v1', phone=structuredClone(store.getState());
 localStorage.setItem(key,JSON.stringify({url:'https://panel.cinema-pro.online:9444',token:'obsolete',base,version:15}));
 const migrated=await import('../web/sync.js?server-move');
 assert.equal(migrated.connectionInfo().connected,false);
 assert.deepEqual(store.getState(),phone);
 const fresh=migrated.defaultServer();
 let uploaded;
 globalThis.fetch=async(url,options)=>{
  assert.equal(new URL(url).origin,fresh);
  assert.notEqual(options.headers.Authorization,'Bearer obsolete');
  const payload=url.endsWith('/api/login')?{token:'new-session',username:'owner'}:
   url.endsWith('/api/state')?{state:initialState(),serverVersion:0}:
   {state:(uploaded=JSON.parse(options.body).state),serverVersion:1};
  return {ok:true,status:200,json:async()=>payload};
 };
 await migrated.connectServer(fresh,'owner','test');
 assert.equal(migrated.connectionInfo().status,'Синхронизировано');
 assert.deepEqual(uploaded,phone);
});
