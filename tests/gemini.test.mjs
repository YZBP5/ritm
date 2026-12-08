import test from 'node:test';import assert from 'node:assert/strict';import {chatReply} from '../server/gemini.mjs';import {initialState} from '../web/core.js';
test('secretary uses current context and returns a validated proposal without writing data',async()=>{const state=initialState();const before=JSON.stringify(state);const result=await chatReply({input:{message:'Добавь прогулку',state},state,config:{secretaryMemoryFile:'.tmp/no-memory'},generate:async body=>{assert.ok(body.contents.at(-1).parts[0].text.includes('Добавь прогулку'));return JSON.stringify({reply:'Предлагаю прогулку',proposal:{schema_version:1,import_id:'chat-test',base_revision:state.revision,operations:[{action:'add',entity:'task',data:{title:'Прогулка'}}]}});}});assert.ok(result.proposal);assert.equal(JSON.stringify(state),before);});
test('invalid actions are repaired automatically; permanent errors never claim success',async()=>{const state=initialState();let calls=0;const result=await chatReply({input:{message:'Добавь прогулку'},state,config:{secretaryMemoryFile:'.tmp/no-memory'},generate:async body=>{calls++;if(calls===1)return JSON.stringify({reply:'Записал',proposal:{operations:[{action:'delete'}]}});assert.ok(body.contents.at(-1).parts[0].text.includes('Ошибочный объект:'));return JSON.stringify({reply:'Прогулка',proposal:{schema_version:1,import_id:'repaired',base_revision:state.revision,operations:[{action:'add',entity:'task',data:{title:'Прогулка'}}]}});}});assert.equal(calls,2);assert.ok(result.proposal);await assert.rejects(chatReply({input:{message:'Привет'},state,config:{},generate:async()=>JSON.stringify({reply:'Записал',proposal:{operations:[]}})}),/Не удалось сохранить/);await assert.rejects(chatReply({input:{message:'Фото',photos:'["https://example.com"]'},state,config:{}}));});

import {applySecretaryResult} from '../server/secretary.mjs';
test('automatic actions span sections and reject invalid settings atomically',()=>{
 const state=initialState();const proposal={schema_version:1,import_id:'multi-section',base_revision:state.revision,operations:[{action:'add',entity:'note',data:{title:'Записать идею'}},{action:'add',entity:'shopping',data:{name:'Хлеб'}},{action:'add',entity:'alarm',data:{title:'Проснуться',date:'2030-11-12',time:'08:00',enabled:true}}]};
 const result=applySecretaryResult({proposal},state);assert.equal(result.state.notes.length,1);assert.equal(result.state.shopping.length,1);assert.equal(result.state.alarms.length,1);assert.equal(state.notes.length,0);
 assert.throws(()=>applySecretaryResult({proposal,settings:{monthlyBudget:-1}},state));assert.equal(state.alarms.length,0);
});

import {proactiveWindow,planCheckIn} from '../server/proactive.mjs';
import {mkdtemp} from 'node:fs/promises';
import path from 'node:path';
test('proactive secretary respects quiet hours, opt-out and limits; schedules a useful question once',async()=>{
 const state=initialState(),now=new Date(2030,10,12,12,0);assert.equal(proactiveWindow(state,now),true);assert.equal(proactiveWindow(state,new Date(2030,10,12,23,0)),false);assert.equal(proactiveWindow(state,now,{day:'2030-11-12',count:2}),false);state.settings.secretaryProactive=false;assert.equal(proactiveWindow(state,now),false);state.settings.secretaryProactive=true;
 const dataDir=await mkdtemp(path.resolve('.tmp/server-test-'));const config={secretaryMemoryFile:'.tmp/no-memory'};
 const proposal=await planCheckIn({state,dataDir,config,now,generate:async()=>JSON.stringify({reply:'Как самочувствие? Нужен перерыв?',proposal:null})});assert.equal(proposal.operations[0].data.time,'12:30');assert.equal(proposal.operations[0].data.date,'2030-11-12');assert.equal(await planCheckIn({state,dataDir,config,now,generate:()=>{throw Error('Must not call twice');}}),null);
});

import {generateAhub,tokenBalance} from '../server/ahub.mjs';
import {writeFile} from 'node:fs/promises';
test('A-hub forwards the selected model and displays provider balance including zero',async()=>{
 const directory=await mkdtemp(path.resolve('.tmp/server-test-'));
 const config={ahubFile:path.join(directory,'test-key.json')};
 await writeFile(config.ahubFile,JSON.stringify({apiKey:'sk-ahub-test-fixture'}));
 const model='deepseek-v4.1-flash-1017-thinking';
 const balance=await tokenBalance(config,async(url,options)=>{
  assert.equal(url,'https://aeth.hvmforum.space/v1/usage');
  assert.ok(options.headers.Authorization);
  return {status:200,data:{object:'usage',remaining_tokens:0,models:[model]}};
 });
 assert.deepEqual(balance,{remaining:0,models:[model]});
 await chatReply({input:{message:'Привет',model},state:initialState(),config,generate:body=>generateAhub(body,model,config,async(url,options)=>{
  assert.equal(url,'https://aeth.hvmforum.space/v1/chat/completions');
  assert.equal(options.body.model,model);
  assert.equal(options.body.messages.at(-1).content,'Привет');
  assert.equal(options.body.max_tokens,120);
  return {status:200,data:{choices:[{message:{content:'{"reply":"Привет!","proposal":null}'}}]}};
 })});
});

test('an interrupted multi-file response is regenerated once before any changes are applied',async()=>{
 const photo='data:image/jpeg;base64,/9j/2Q==';
 const document={name:'sample.txt',mimeType:'text/plain',data:Buffer.from('Вложенный текст').toString('base64')};
 const input={message:'Прочитай вложения',photos:JSON.stringify([photo,photo]),documents:[document]};
 let calls=0;
 const result=await chatReply({input,state:initialState(),config:{secretaryMemoryFile:'.tmp/no-memory'},generate:async body=>{
  const parts=body.contents.at(-1).parts;
  assert.equal(parts.filter(p=>p.inlineData).length,2);
  assert.ok(parts.some(p=>p.text?.includes('Вложенный текст')));
  return ++calls===1?'{"reply":"обрыв':'{"reply":"Готово","proposal":null}';
 }});
 assert.equal(calls,2);assert.equal(result.reply,'Готово');assert.equal(result.proposal,null);
});
