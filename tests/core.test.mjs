import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,parseProposal,buildPrompt,validateState} from '../web/core.js';
const proposal=(s,operations,extra={})=>JSON.stringify({schema_version:1,import_id:'test-import',base_revision:s.revision,operations,...extra});
test('six entities can be imported together without mutating original',()=>{
 const s=initialState();const ops=[
  {action:'add',entity:'task',data:{title:'Домашка',date:'2026-11-04',duration:5}},
  {action:'add',entity:'note',data:{title:'Идея',body:'Текст'}},
  {action:'add',entity:'shopping',data:{name:'Овсянка',quantity:'1 кг',price:150}},
  {action:'add',entity:'lesson',data:{title:'Математика',week:'A',day:1,time:'09:00',end:'10:30'}},
  {action:'add',entity:'health',data:{date:'2026-11-04',energy:3,steps:4000}},
  {action:'add',entity:'workout',data:{title:'Зал',date:'2026-11-04',friend:'Друг'}}
 ];const r=parseProposal(proposal(s,ops),s);assert.equal(r.changes.length,6);assert.equal(r.state.revision,1);assert.equal(s.tasks.length,0);validateState(r.state);
});
test('stale context and replay are rejected',()=>{
 const s=initialState();s.revision=5;
 assert.throws(()=>parseProposal(proposal(s,[{action:'add',entity:'task',data:{title:'x'}}],{base_revision:4}),s),/устарел/);
 s.imports.push('test-import');assert.throws(()=>parseProposal(proposal(s,[{action:'add',entity:'task',data:{title:'x'}}]),s),/уже применён/);
});
test('invalid operation rolls back the whole batch',()=>{
 const s=initialState();assert.throws(()=>parseProposal(proposal(s,[{action:'add',entity:'task',data:{title:'valid'}},{action:'execute',entity:'task',data:{command:'bad'}}]),s));assert.equal(s.tasks.length,0);
});
test('rejects illegal fields, invalid dates, values and IDs',()=>{
 const invalid=[{title:'x',date:'2026-02-30'},{title:'x',time:'25:00'},{title:'x',duration:-4},{title:' '},{title:'x',script:'alert(1)'},{title:'x',done:'true'}];
 for(const data of invalid){const s=initialState();assert.throws(()=>parseProposal(proposal(s,[{action:'add',entity:'task',data}]),s));}
 const s=initialState();assert.throws(()=>parseProposal(proposal(s,[{action:'update',entity:'task',id:'missing',data:{title:'x'}}]),s),/не найдена/);
});
test('update and delete use existing IDs and validate combined lesson times',()=>{
 const s=initialState();s.tasks.push({id:'t',title:'Старое'});
 let r=parseProposal(proposal(s,[{action:'update',entity:'task',id:'t',data:{title:'Новое',done:true}}]),s);
 assert.equal(r.state.tasks[0].title,'Новое');assert.equal(r.changes[0].before.title,'Старое');
 r=parseProposal(proposal(s,[{action:'delete',entity:'task',id:'t'}]),s);assert.equal(r.state.tasks.length,0);
 s.lessons.push({id:'l',title:'Пара',week:'A',day:1,time:'09:00',end:'10:30'});
 assert.throws(()=>parseProposal(proposal(s,[{action:'update',entity:'lesson',id:'l',data:{time:'11:00'}}]),s),/время/);
});
test('markdown fenced JSON is accepted',()=>{const s=initialState();assert.equal(parseProposal('```json\n'+proposal(s,[{action:'add',entity:'task',data:{title:'x'}}])+'\n```',s).changes.length,1);});
test('private context is excluded unless selected',()=>{const s=initialState();s.notes.push({id:'n',title:'PRIVATE NOTE'});s.health.push({id:'h',date:'2026-11-03',symptoms:'PRIVATE HEALTH'});const p=buildPrompt(s,'Помоги',['tasks']);assert.ok(!p.includes('PRIVATE NOTE'));assert.ok(!p.includes('PRIVATE HEALTH'));assert.ok(buildPrompt(s,'',['notes']).includes('PRIVATE NOTE'));});
test('corrupt backup and duplicate IDs are rejected',()=>{assert.throws(()=>validateState({version:99}));const s=initialState();s.tasks=[{id:'x',title:'A'},{id:'x',title:'B'}];assert.throws(()=>validateState(s),/ID/);});
