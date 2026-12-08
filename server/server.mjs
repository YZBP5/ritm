import {tokenBalance} from './ahub.mjs';
import {transcribe,synthesize} from './voice.mjs';
import {releaseName,releaseList,releasesPage} from './releases.mjs';
import {planCheckIn} from './proactive.mjs';
import {applySecretaryResult} from './secretary.mjs';
import {chatReply} from './gemini.mjs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {initialState,validateState,parseProposal,buildPrompt} from '../web/core.js';
import {mergeStates} from '../web/sync-model.js';
import {buildReminders} from '../web/reminders.js';
import {buildWakeAlarms} from '../web/wake-alarms.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
export function passwordHash(password,salt=randomBytes(16).toString('hex')){return {salt,hash:scryptSync(password,salt,64).toString('hex')};}
export function verifyPassword(password,record){const actual=scryptSync(password,record.salt,64);const expected=Buffer.from(record.hash,'hex');return expected.length===actual.length&&timingSafeEqual(actual,expected);}
export async function createApp({dataDir,config,webRoot=path.resolve('web'),secure=false,generateChat}){
 
 await mkdir(path.join(dataDir,'history'),{recursive:true});
 const file=path.join(dataDir,'state.json');
 let envelope;
 try{envelope=JSON.parse(await readFile(file,'utf8'));validateState(envelope.state);}catch(e){if(e.code!=='ENOENT')throw e;envelope={serverVersion:0,state:initialState(),updatedAt:new Date().toISOString()};}
 let voiceBusy=false;let chatBusy=false;let chatHistory=[];try{chatHistory=JSON.parse(await readFile(path.join(dataDir,'chat.json'),'utf8'));if(!Array.isArray(chatHistory))chatHistory=[];}catch{}
 const sessions=new Map(),attempts=new Map();let queue=Promise.resolve();
 const persist=async(state,actor)=>{
  const next={serverVersion:envelope.serverVersion+1,state,updatedAt:new Date().toISOString()};
  if(envelope.serverVersion>0)await writeFile(path.join(dataDir,'history',`${envelope.serverVersion}.json`),JSON.stringify(envelope),{mode:0o600});
  await writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});await rename(file+'.tmp',file);envelope=next;
  // No credentials, note bodies, or health details in audit metadata.
  await writeFile(path.join(dataDir,'last-action.json'),JSON.stringify({version:next.serverVersion,at:next.updatedAt,actor}),{mode:0o600});
 };
 const json=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
 const body=async req=>{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>12000000)throw Object.assign(Error('Request too large'),{status:413});chunks.push(chunk);}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{throw Object.assign(Error('Invalid JSON'),{status:400});}};
 const authenticate=req=>{
  const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(token.length<20)return null;
  if(config.agentTokenHash&&hash(token)===config.agentTokenHash)return 'agent';
  const session=sessions.get(hash(token));return session&&session.expires>Date.now()?'owner':null;
 };
 const handler=async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  const origin=req.headers.origin;
  const own=`${secure?'https':'http'}://${req.headers.host}`;
  const allowed=[own,'https://appassets.androidplatform.net',...(config.allowedOrigins||[])];
  if(origin&&allowed.includes(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  if(req.method==='OPTIONS'){if(origin&&!allowed.includes(origin))return json(res,403,{error:'Origin denied'});res.writeHead(204,{'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'600'});return res.end();}
  try{
   const url=new URL(req.url,own),endpoint=url.pathname;
   if(endpoint==='/api/health')return json(res,200,{ok:true,version:'0.9.3'});
   if(['/downloads','/downloads/','/download'].includes(endpoint)&&req.method==='GET'){
    const files=await releaseList(path.resolve(webRoot,'../releases'));
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(releasesPage(files));
   }
   if(endpoint.startsWith('/download/')&&releaseName.test(endpoint.slice(10))&&['GET','HEAD'].includes(req.method)){
    const filename=endpoint.slice(10),apk=await readFile(path.resolve(webRoot,'../releases/'+filename));
    res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':`attachment; filename="${filename}"`,'Content-Length':apk.length,'Cache-Control':'no-cache'});return res.end(req.method==='HEAD'?undefined:apk);
   }
   if(endpoint.startsWith('/api/')&&origin&&!allowed.includes(origin))return json(res,403,{error:'Origin denied'});
   if(endpoint==='/api/login'&&req.method==='POST'){
    const key=req.socket.remoteAddress;const attempt=attempts.get(key)||{count:0,until:Date.now()+600000};
    if(attempt.until<Date.now()){attempt.count=0;attempt.until=Date.now()+600000;}if(attempt.count>=10)return json(res,429,{error:'Слишком много попыток. Подожди 10 минут.'});
    const input=await body(req);attempt.count++;attempts.set(key,attempt);
    if(typeof input.password!=='string'||input.password.length>200||input.username!==config.username||!verifyPassword(input.password,config.password))return json(res,401,{error:'Неверный логин или пароль'});
    attempts.delete(key);const token=randomBytes(32).toString('base64url');sessions.set(hash(token),{expires:Date.now()+90*86400000});
    // Persist sessions as hashes, so a restart doesn't sign out the phone.
    await writeFile(path.join(dataDir,'sessions.json'),JSON.stringify([...sessions]),{mode:0o600});return json(res,200,{token,username:config.username});
   }
   if(endpoint.startsWith('/api/')){
    const actor=authenticate(req);if(!actor)return json(res,401,{error:'Войди в приложение'});
    if(['/api/voice/transcribe','/api/voice/speak'].includes(endpoint)&&req.method==='POST'){
     if(voiceBusy)return json(res,429,{error:'Дождись обработки голоса'});voiceBusy=true;
     try{const input=await body(req);return json(res,200,await (endpoint.endsWith('/transcribe')?transcribe(input,config):synthesize(input,config)));}finally{voiceBusy=false;}
    }
    if(endpoint==='/api/chat/balance'&&req.method==='GET')return json(res,200,await tokenBalance(config));
    if(endpoint==='/api/chat'&&req.method==='GET')return json(res,200,{messages:chatHistory});
    if(['/api/chat','/api/chat/ahub'].includes(endpoint)&&req.method==='POST'){
     if(chatBusy)return json(res,429,{error:'Дождись ответа секретаря'});chatBusy=true;
     try{
      const input=await body(req);let result;
      for(let attempt=0;attempt<2;attempt++){
       const snapshot=structuredClone(envelope.state);
       result=await chatReply({input:{...input,state:undefined},state:snapshot,history:chatHistory,config,generate:generateChat});
       const operation=async()=>{
        if(envelope.state.revision!==snapshot.revision)return false;
        const applied=applySecretaryResult(result,envelope.state);
        if(applied.count){await persist(applied.state,'secretary');result.reply+='\n\nСохранено в Ритме: '+applied.count+' изменений.';}
        result={reply:result.reply,proposal:null,applied:applied.count,revision:envelope.state.revision};return true;
       };
       const run=queue.then(operation);queue=run.catch(()=>{});
       if(await run)break;
       result=null;
      }
      if(!result)throw Object.assign(Error('Данные менялись во время ответа. Изменения не сохранены; повтори запрос.'),{status:409});
      const next=[...chatHistory,{role:'user',text:input.message},{role:'assistant',text:result.reply}].slice(-80);
      // Failure to save chat history must not turn a committed action into a retry.
      try{await writeFile(path.join(dataDir,'chat.json'),JSON.stringify(next),{mode:0o600});}catch{}
      chatHistory=next;return json(res,200,result);
     }finally{chatBusy=false;}
    }
    if(endpoint==='/api/state'&&req.method==='GET')return json(res,200,envelope);
    if(endpoint==='/api/reminders'&&req.method==='GET')return json(res,200,{serverVersion:envelope.serverVersion,items:buildReminders(envelope.state),alarms:buildWakeAlarms(envelope.state)});
    if(endpoint==='/api/instructions'&&req.method==='GET')return json(res,200,{prompt:buildPrompt(envelope.state,'Управляй данными через API, пользователь ничего не копирует.',['tasks','notes','shopping','lessons','health','workouts','shifts','review']),serverVersion:envelope.serverVersion});
    if(endpoint==='/api/logout'&&req.method==='POST'){sessions.delete(hash((req.headers.authorization||'').replace(/^Bearer /,'')));await writeFile(path.join(dataDir,'sessions.json'),JSON.stringify([...sessions]),{mode:0o600});return json(res,200,{ok:true});}
    if(req.method!=='POST')return json(res,404,{error:'Unknown endpoint'});
    const input=await body(req);
    const operation=async()=>{
     if(endpoint==='/api/settings'){
      if(input.base_revision!==envelope.state.revision)throw Object.assign(Error('Настройки изменились. Прочитай актуальное состояние.'),{status:409});
      const allowed=new Set(['theme','monthlyBudget','commuteMinutes','departureBuffer','name','stepGoal','tone']);
      if(!input.settings||typeof input.settings!=='object'||Array.isArray(input.settings)||Object.keys(input.settings).some(k=>!allowed.has(k)))throw Error('Недопустимая настройка');
      const state=structuredClone(envelope.state);Object.assign(state.settings,input.settings);state.revision++;validateState(state);await persist(state,actor);return envelope;
     }
     if(endpoint==='/api/departure'){
      const state=structuredClone(envelope.state);state.departures[input.date]=input.status;state.revision++;validateState(state);await persist(state,actor);return envelope;
     }
     if(endpoint==='/api/proposals'){
      if(input.serverVersion!==envelope.serverVersion)throw Object.assign(Error('Данные изменились. Прочитай актуальное состояние.'),{status:409});
      const result=parseProposal(JSON.stringify(input.proposal),envelope.state);
      if(input.preview)return {changes:result.changes,serverVersion:envelope.serverVersion};
      await persist(result.state,actor);return {...envelope,changes:result.changes};
     }
     if(endpoint==='/api/sync'){
      const local=validateState(input.state),base=validateState(input.base);
      const merged=mergeStates(base,local,envelope.state);
      const withoutRevision=s=>{const c=structuredClone(s);delete c.revision;return JSON.stringify(c);};
      if(withoutRevision(merged)!==withoutRevision(envelope.state))await persist(merged,actor);
      return envelope;
     }
     throw Object.assign(Error('Unknown endpoint'),{status:404});
    };
    const run=queue.then(operation);queue=run.catch(()=>{});return json(res,200,await run);
   }
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
   const name=decodeURIComponent(endpoint==='/'?'/index.html':endpoint);
   const target=path.resolve(webRoot,'.'+name);
   if(!target.startsWith(path.resolve(webRoot)+path.sep)||!['.html','.css','.js','.svg'].includes(path.extname(target)))return json(res,404,{error:'Not found'});
   const content=await readFile(target);const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}[path.extname(target)];
   res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:content);
  }catch(e){json(res,e.status||(e.conflicts?409:e.code==='ENOENT'?404:400),{error:e.message,conflicts:e.conflicts});}
 };
 try{for(const [key,value] of JSON.parse(await readFile(path.join(dataDir,'sessions.json'),'utf8')))if(value.expires>Date.now())sessions.set(key,value);}catch(e){if(e.code!=='ENOENT')throw e;}
 return {handler,getState:()=>structuredClone(envelope),async proactive(){
  if(chatBusy||envelope.serverVersion===0)return;chatBusy=true;
  try{const snapshot=structuredClone(envelope.state);const proposal=await planCheckIn({state:snapshot,dataDir,config});if(!proposal)return;
   const run=queue.then(async()=>{if(envelope.state.revision!==snapshot.revision)return;const result=parseProposal(JSON.stringify(proposal),envelope.state);const added=result.state.tasks.at(-1);added.id='secretary-checkin-'+Date.now();await persist(result.state,'secretary-proactive');});queue=run.catch(()=>{});await run;
  }finally{chatBusy=false;}
 }};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const config=JSON.parse(await readFile(process.env.RHYTHM_CONFIG||'.private/server.json','utf8'));
 process.env.TZ=config.timezone||'Europe/Moscow';
 const secure=!!config.tlsKey;const app=await createApp({dataDir:config.dataDir||'.private/data',config,secure});
 const server=secure?https.createServer({key:await readFile(config.tlsKey),cert:await readFile(config.tlsCert)},app.handler):http.createServer(app.handler);
 server.requestTimeout=15000;server.headersTimeout=10000;
 setInterval(()=>app.proactive().catch(()=>{}),10*60000).unref();
 setTimeout(()=>app.proactive().catch(()=>{}),60000).unref();
 server.listen(config.port||8787,config.host||'127.0.0.1',()=>console.log(`Ритм ${secure?'HTTPS':'HTTP'} ready on port ${config.port||8787}`));
}
