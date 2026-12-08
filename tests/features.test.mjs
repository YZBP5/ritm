import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,validateState,parseProposal} from '../web/core.js';
import {mergeStates} from '../web/sync-model.js';
import {buildReminders,departureStatus} from '../web/reminders.js';
import {quickTask} from '../web/quick-entry.js';
import {intervalMinutes,taskOnDate} from '../web/calendar.js';
import {monthSummary,ledger} from '../web/finance.js';
test('overnight intervals are calculated for forms, quick input and API',()=>{
 assert.equal(intervalMinutes('2026-11-05','21:00','09:00'),720);
 assert.deepEqual(quickTask('21–9 Сон','2026-11-05'),{title:'Сон',date:'2026-11-05',time:'21:00',end:'09:00',duration:720});
 const s=initialState();s.tasks.push({id:'sleep',title:'Сон',date:'2026-11-05',time:'21:00',end:'09:00'});validateState(s);assert.equal(s.tasks[0].duration,720);assert.ok(taskOnDate(s.tasks[0],'2026-11-06'));assert.ok(!taskOnDate(s.tasks[0],'2026-11-07'));
});
test('notifications cover departure, last chance, all classes, tasks without time and priority',()=>{
 const s=initialState(),now=new Date('2026-11-05T07:00:00').getTime();s.tasks.push({id:'t',title:'Дело',date:'2026-11-05'});
 const items=buildReminders(s,now);assert.ok(items.find(i=>i.id==='task-t'));assert.ok(items.find(i=>i.id==='leave-2026-11-05'));assert.ok(items.find(i=>i.id==='leave-check-2026-11-05'));assert.equal(items.filter(i=>i.id.startsWith('lesson-')&&i.title.includes('пара')&&new Date(i.time).getDate()===5).length,3);
 assert.equal(new Date(items.find(i=>i.id==='leave-2026-11-05').time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),'11:35');assert.ok(items.every(i=>i.urgent));
 s.departures['2026-11-05']='left';assert.ok(!buildReminders(s,now).some(i=>i.id==='leave-check-2026-11-05'));assert.equal(departureStatus(s,'2026-11-05',now).state,'left');
 s.settings.notifications=false;assert.deepEqual(buildReminders(s,now),[]);
});
test('two offline edits merge without losing either record or independent fields',()=>{
 const base=initialState();base.tasks.push({id:'t',title:'Task',done:false});const local=structuredClone(base),remote=structuredClone(base);
 local.tasks[0].done=true;remote.tasks[0].title='Remote title';local.notes.push({id:'ln',title:'Local note'});remote.shopping.push({id:'rs',name:'Remote purchase'});
 const merged=mergeStates(base,local,remote);assert.equal(merged.tasks[0].done,true);assert.equal(merged.tasks[0].title,'Remote title');assert.equal(merged.notes[0].id,'ln');assert.equal(merged.shopping[0].id,'rs');
});
test('conflicting edit and delete-versus-edit do not overwrite either version',()=>{
 const base=initialState();base.tasks.push({id:'t',title:'Task'});const local=structuredClone(base),remote=structuredClone(base);local.tasks[0].title='Local';remote.tasks[0].title='Remote';assert.throws(()=>mergeStates(base,local,remote),e=>e.conflicts.includes('tasks.t.title'));local.tasks=[];assert.throws(()=>mergeStates(base,local,remote));assert.equal(remote.tasks[0].title,'Remote');
});
test('expenses, budget and paid shifts are counted without duplicate income',()=>{
 const s=initialState();s.settings.monthlyBudget=10000;s.transactions.push({id:'e',title:'Кофе',date:'2026-11-05',amount:250,direction:'expense',category:'Кафе и перекусы',impulse:true});s.shifts.push({id:'w',title:'Смена',date:'2026-11-03',time:'22:00',end:'08:00',paid:true,paidDate:'2026-11-05',amount:4000});validateState(s);
 const m=monthSummary(s,'2026-11');assert.equal(m.expenses,250);assert.equal(m.income,4000);assert.equal(m.left,9750);assert.equal(m.impulse,250);assert.deepEqual(m.categories,[['Кафе и перекусы',250]]);
 s.transactions.push({id:'manualshift',title:'Смена',date:'2026-11-05',amount:4000,direction:'income',source:'shift',sourceId:'w'});assert.equal(ledger(s).filter(t=>t.direction==='income').length,1);
});
test('bad theme and negative expenses rejected; old copies migrate',()=>{
 const s=initialState();delete s.transactions;delete s.departures;delete s.settings.theme;validateState(s);assert.equal(s.settings.theme,'dark');assert.deepEqual(s.transactions,[]);
 s.settings.theme='bad';assert.throws(()=>validateState(s));s.settings.theme='light';s.transactions.push({id:'e',title:'bad',date:'2026-11-05',direction:'expense',amount:-2});assert.throws(()=>validateState(s));
});
