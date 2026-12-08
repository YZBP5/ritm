import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../web/core.js';
import {today} from '../web/views/today.js';
import {tasks} from '../web/views/tasks.js';
import {notes} from '../web/views/notes.js';
import {study} from '../web/views/study.js';
import {shopping} from '../web/views/shopping.js';
import {health} from '../web/views/health.js';
import {gym} from '../web/views/gym.js';
import {settings} from '../web/views/settings.js';
import {roadmap} from '../web/views/roadmap.js';
import {shifts} from '../web/views/shifts.js';
import {finance} from '../web/views/finance.js';
const memory=new Map();
globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
globalThis.window=new EventTarget();
const {ai}=await import('../web/views/ai.js');
const store=await import('../web/state.js');
const views=[today,tasks,notes,study,shopping,health,gym,ai,settings,roadmap,shifts,finance];
test('all screens render empty state without fabricated personal records',()=>{
 const s=initialState();for(const view of views){const html=view(s);assert.equal(typeof html,'string');assert.ok(html.length>100);assert.ok(!html.includes('undefined'));}
 assert.ok(today(s,'2026-11-23').includes('Нет записей'));assert.equal(s.tasks.length,0);
});
test('all screens render populated state and escape user content',()=>{
 const s=initialState(),evil='<img src=x onerror=alert(1)>';
 s.tasks=[{id:'t',title:evil,date:'2026-11-03',duration:5,firstStep:evil}];
 s.notes=[{id:'n',title:evil,body:evil,createdAt:'2026-11-03T12:00:00Z'}];
 s.lessons=[{id:'l',title:evil,week:'A',day:1,time:'09:00',end:'10:30',room:evil}];
 s.shopping=[{id:'s',name:evil,quantity:'1',price:90,stock:evil}];
 s.health=[{id:'h',date:'2026-11-03',steps:5000,energy:3,symptoms:evil}];
 s.workouts=[{id:'w',title:evil,date:'2026-11-03',friend:evil,plan:evil}];
 for(const view of views){const html=view(s);assert.ok(!html.includes(evil),view.name+' must escape HTML');}
});
test('storage writes are transactional and undo restores snapshot with a new revision',()=>{
 store.mutate(s=>s.tasks.push({id:'t',title:'Сначала'}));
 const before=store.getState(),next=structuredClone(before);next.tasks[0].title='После импорта';next.revision++;
 store.commit(next,{undo:true});store.mutate(s=>s.tasks.push({id:'later',title:'Позже'}));
 store.undoImport();assert.equal(store.getState().tasks.length,1);assert.equal(store.getState().tasks[0].title,'Сначала');assert.ok(store.getState().revision>next.revision);
 const current=store.getState(),set=localStorage.setItem;localStorage.setItem=()=>{throw Error('Quota exceeded');};
 assert.throws(()=>store.mutate(s=>s.tasks=[]),/Quota/);assert.equal(store.getState(),current);localStorage.setItem=set;
});

test('chat clears its composer immediately, restores failed attachments, and keeps one sent message',async()=>{
 const chat=await import('../web/chat.js');
 chat.setChatDraft('Два снимка');
 chat.addChatFiles([{name:'один.jpg',type:'image/jpeg',size:200},{name:'два.jpg',type:'image/jpeg',size:200}]);
 let reject;
 const first=chat.askSecretary('Два снимка',()=>new Promise((_,r)=>{reject=r}),async()=>'data:image/jpeg;base64,eA==');
 assert.ok(!chat.chatView().includes('>Два снимка</textarea>'));
 await new Promise(r=>setTimeout(r,0));reject(Error('Нет сети'));await assert.rejects(first);
 assert.ok(chat.chatView().includes('>Два снимка</textarea>'));assert.ok(chat.chatView().includes('Убрать два.jpg'));
 await chat.askSecretary('Два снимка',async input=>{assert.equal(JSON.parse(input.photos).length,2);return {reply:'Оба снимка получены'}},async()=>'data:image/jpeg;base64,eA==');
 assert.equal((chat.chatView().match(/<p>Два снимка<\/p>/g)||[]).length,1);
 assert.ok(!chat.chatView().includes('Убрать два.jpg'));
});
