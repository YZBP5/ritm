import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdir,mkdtemp,readFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createApp,passwordHash} from '../server/server.mjs';
import {initialState} from '../web/core.js';
test('single-user API authenticates, applies direct edits, rejects stale writes and preserves offline changes',async()=>{
 await mkdir('.tmp',{recursive:true});const dir=await mkdtemp(path.resolve('.tmp/server-test-'));
 const token='test-agent-token-that-is-long-enough';const config={username:'owner',password:passwordHash('test-password-123'),agentTokenHash:createHash('sha256').update(token).digest('hex')};
 const app=await createApp({dataDir:dir,config});const server=http.createServer(app.handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const root='http://127.0.0.1:'+server.address().port;
 const request=(url,method='GET',body,auth=token,extra={})=>fetch(root+url,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{}),...extra},body:body?JSON.stringify(body):undefined});
 try{
  assert.equal((await request('/api/state','GET',undefined,null)).status,401);
  assert.equal((await request('/api/login','POST',{username:'other',password:'test-password-123'},null)).status,401);
  let response=await request('/api/login','POST',{username:'owner',password:'test-password-123'},null);assert.equal(response.status,200);const session=(await response.json()).token;assert.ok(session.length>20);
  const before=await (await request('/api/state')).json();
  const proposal={schema_version:1,import_id:'direct-test',base_revision:before.state.revision,operations:[{action:'add',entity:'task',data:{title:'From terminal',date:'2026-11-05',time:'21:00',end:'09:00'}}]};
  const payload={serverVersion:before.serverVersion,proposal};
  response=await request('/api/proposals','POST',{...payload,preview:true});assert.equal(response.status,200);assert.equal(app.getState().state.tasks.length,0);
  response=await request('/api/proposals','POST',payload);assert.equal(response.status,200);const added=await response.json();assert.equal(added.state.tasks[0].duration,720);
  assert.equal((await request('/api/proposals','POST',payload)).status,409);
  const local=initialState();local.notes.push({id:'offline',title:'Offline note'});
  response=await request('/api/sync','POST',{state:local,base:initialState()});assert.equal(response.status,200);const synced=await response.json();assert.equal(synced.state.notes[0].id,'offline');assert.equal(synced.state.tasks[0].title,'From terminal');
  assert.equal((await request('/api/state','GET',undefined,token,{Origin:'https://evil.example'})).status,403);
  assert.equal((await request('/../.private/server.json')).status,404);
  const reminders=await request('/api/reminders');assert.equal(reminders.status,200);assert.ok(Array.isArray((await reminders.json()).items));
  response=await request('/api/logout','POST',{},session);assert.equal(response.status,200);assert.equal((await request('/api/state','GET',undefined,session)).status,401);
  const saved=JSON.parse(await readFile(path.join(dir,'state.json'),'utf8'));assert.equal(saved.state.notes[0].title,'Offline note');assert.ok(!JSON.stringify(saved).includes(token));
 }finally{await new Promise(r=>server.close(r));}
});

test('chat automatically persists a real alarm, retries concurrent edits, and exposes it to Android reminders',async()=>{
 const dir=await mkdtemp(path.resolve('.tmp/server-test-'));const token='secretary-test-token-long-enough';
 const config={agentTokenHash:createHash('sha256').update(token).digest('hex'),secretaryMemoryFile:'.tmp/no-memory'};
 let request,calls=0;
 const app=await createApp({dataDir:dir,config,generateChat:async body=>{
  const prompt=body.contents.at(-1).parts[0].text;const revision=Number(prompt.match(/"revision":\s*(\d+)/)[1]);
  assert.ok(body.systemInstruction.parts[0].text.includes('Не проси подтвердить'));
  assert.equal(JSON.parse(prompt).fields.alarm.time,'time');
  if(calls++===0){const before=app.getState();await request('/api/proposals',{serverVersion:before.serverVersion,proposal:{schema_version:1,import_id:'concurrent-note',base_revision:before.state.revision,operations:[{action:'add',entity:'note',data:{title:'Сохранить параллельную правку'}}]}});}
  return JSON.stringify({reply:'Устанавливаю будильник.',settings:{sleepAlarm:true},proposal:{schema_version:1,import_id:'auto-alarm-'+calls,base_revision:revision,operations:[{action:'add',entity:'alarm',data:{title:'Тест',date:'2030-11-11',time:'08:10',enabled:true,daily:false}}]}});
 }});
 const server=http.createServer(app.handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));const root='http://127.0.0.1:'+server.address().port;
 request=async(url,body)=>{const r=await fetch(root+url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});assert.equal(r.status,200);return r.json();};
 try{const result=await request('/api/chat',{message:'Поставь будильник',state:initialState()});assert.equal(calls,2);assert.equal(result.proposal,null);assert.equal(result.applied,2);const state=await request('/api/state');assert.equal(state.state.alarms.length,1);assert.equal(state.state.tasks.length,0);assert.equal(state.state.notes.length,1);assert.equal(state.state.settings.sleepAlarm,true);const reminders=await request('/api/reminders');assert.equal(reminders.alarms.length,1);assert.equal(reminders.alarms[0].id,'manual-'+state.state.alarms[0].id);const saved=JSON.parse(await readFile(path.join(dir,'state.json'),'utf8'));assert.equal(saved.state.alarms.length,1);}finally{await new Promise(r=>server.close(r));}
});

import {writeFile} from 'node:fs/promises';
import {releaseList,releasesPage,releaseName} from '../server/releases.mjs';
test('download catalog lists only APKs, sorts versions numerically and hashes exact files',async()=>{
 const dir=await mkdtemp(path.resolve('.tmp/release-test-'));for(const name of ['rhythm-0.8.3.apk','rhythm-0.8.10.apk','rhythm-0.1.apk','credentials.json','rhythm-0.8-source.tar.gz'])await writeFile(path.join(dir,name),'test-'+name);
 const list=await releaseList(dir);assert.deepEqual(list.map(f=>f.version),['0.8.10','0.8.3','0.1']);assert.equal(list[0].sha256,createHash('sha256').update('test-rhythm-0.8.10.apk').digest('hex'));assert.equal(releaseName.test('../rhythm-0.1.apk'),false);assert.ok(!releasesPage(list).includes('credentials'));assert.ok(releasesPage(list).includes('/download/rhythm-0.8.10.apk'));
});
