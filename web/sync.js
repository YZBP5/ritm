import {saveRecovery,readRecovery} from './sync-recovery.js';
import {getState,commit} from './state.js';
import {initialState,validateState} from './core.js';
import {mergeStates} from './sync-model.js';
import {SERVER_URL} from './runtime-config.js';
const KEY='rhythm.connection.v1';
let connection=null,busy=false,applying=false,status='Локально',timer,pendingConflict=null;
export const syncConflict=()=>pendingConflict;
export const syncRecovery=readRecovery;
try{const raw=localStorage.getItem(KEY);if(raw){connection=JSON.parse(raw);validateState(connection.base);}}catch{connection=null;}
// Reauthenticate after the server move. Keep the phone's planner and chat intact.
if(connection?.url==='https://panel.cinema-pro.online:9444' && globalThis.location?.hostname==='appassets.androidplatform.net'){
 connection=null;
 localStorage.removeItem(KEY);
 localStorage.removeItem('rhythm.skip-login');
 window.RhythmNative?.configureSync?.('','');
}
const plain=s=>{const copy=structuredClone(s);delete copy.revision;return JSON.stringify(copy);};
export const connectionInfo=()=>({connected:!!connection,url:connection?.url||defaultServer(),username:connection?.username||'',status,conflict:!!pendingConflict});
export function defaultServer(){return location.hostname!=='appassets.androidplatform.net'&&(location.port==='8787'||location.protocol==='https:')?location.origin:SERVER_URL;}
function emit(text){status=text;window.dispatchEvent(new Event('rhythm-sync-status'));}
function save(){localStorage.setItem(KEY,JSON.stringify(connection));}
function setNative(){if(connection){window.RhythmNative?.configureSync?.(connection.url,connection.token);cacheNative();}}
function cacheNative(){if(connection)window.RhythmNative?.cacheSyncSnapshot?.(JSON.stringify(getState()),JSON.stringify(connection.base));}
function validateUrl(value){const url=new URL(value);if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Нужен адрес сервера без пути и пароля');if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('Для удалённого сервера нужен HTTPS');return url.origin;}
async function request(url,path,token,body){
 const r=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(path.startsWith('/api/chat')&&body?360000:path.startsWith('/api/voice/')?120000:15000)});
 const data=await r.json();if(!r.ok)throw Object.assign(Error(data.error||'Сервер недоступен'),{status:r.status,conflicts:data.conflicts});return data;
}
export async function connectServer(url,username,password){
 const origin=validateUrl(url);window.RhythmNative?.setSyncOrigin?.(origin);
 const login=await request(origin,'/api/login',null,{username,password});
 connection={url:origin,username:login.username,token:login.token,base:initialState(),version:0};save();setNative();await synchronize();
}
export async function disconnectServer(){
 const previous=connection;connection=null;localStorage.removeItem(KEY);window.RhythmNative?.configureSync?.('','');emit('Локально');
 if(previous)try{await request(previous.url,'/api/logout',previous.token,{});}catch{}
}
export async function synchronize(){
 if(!connection||busy)return;busy=true;emit('Синхронизация…');
 try{
  window.dispatchEvent(new Event('rhythm-before-sync'));
  const active=connection,snapshot=structuredClone(getState());
  const remote=await request(active.url,'/api/state',active.token);
  let result=remote;
  let merged;
  try{merged=remote.serverVersion===0&&active.version===0?snapshot:mergeStates(active.base,snapshot,remote.state);}catch(error){if(!error.conflicts)throw error;const previous=pendingConflict;pendingConflict={base:structuredClone(active.base),local:snapshot,remote:remote.state,paths:error.conflicts};
   if(!previous||plain(previous.local)!==plain(snapshot)||plain(previous.remote)!==plain(remote.state))await saveRecovery(pendingConflict);
   emit('Конфликт правок — открой сравнение');window.dispatchEvent(new Event('rhythm-sync-conflict'));return;}
  if(plain(merged)!==plain(remote.state))result=await request(active.url,'/api/sync',active.token,{base:remote.state,state:merged});
  validateState(result.state);
  if(connection!==active)return;
  window.dispatchEvent(new Event('rhythm-before-sync'));
  const current=getState();const next=plain(current)===plain(snapshot)?result.state:mergeStates(snapshot,current,result.state);
  if(plain(next)!==plain(current)||next.revision!==current.revision){applying=true;try{commit(next);}finally{applying=false;}}
  active.base=result.state;active.version=result.serverVersion;save();pendingConflict=null;
  cacheNative();
  emit('Синхронизировано');
 }catch(e){emit(e.status===401?'Нужно войти снова':e.status===409?'Данные изменились во время обмена — повторим синхронизацию':e.status===400?'Сервер отклонил новые поля — требуется обновление сервера':'Нет связи — правки сохраняются на телефоне');}
 finally{busy=false;}
}
export async function resolveSyncConflict(choices){
 if(busy)throw Error('Дождись окончания синхронизации');
 const conflict=pendingConflict,active=connection;
 if(!conflict||!active)throw Error('Конфликт уже изменился. Обнови данные.');
 if(plain(getState())!==plain(conflict.local)){await synchronize();throw Error('На телефоне появились новые правки. Открой сравнение заново.');}
 busy=true;
 try{
  const remote=await request(active.url,'/api/state',active.token);
  if(plain(remote.state)!==plain(conflict.remote))throw Error('На сервере появились новые правки. Обнови данные и сравнение.');
  const merged=mergeStates(conflict.base,conflict.local,conflict.remote,choices);
  // Keep both original states before either copy can be changed.
  await saveRecovery(conflict);
  const result=await request(active.url,'/api/sync',active.token,{base:remote.state,state:merged});
  if(connection!==active)throw Error('Подключение изменилось. Копии сохранены.');
  // Edits made while the request was in flight are merged, never discarded.
  const current=getState();const next=plain(current)===plain(conflict.local)?result.state:mergeStates(conflict.local,current,result.state);
  applying=true;try{commit(next);}finally{applying=false;}
  active.base=result.state;active.version=result.serverVersion;save();pendingConflict=null;cacheNative();emit('Синхронизировано');
 }finally{busy=false;}
}
export function initSync(){
 setNative();
 window.addEventListener('rhythm-change',()=>{cacheNative();if(applying)return;clearTimeout(timer);timer=setTimeout(synchronize,800);});
 window.addEventListener('online',synchronize);document.addEventListener('visibilitychange',()=>{if(!document.hidden)synchronize();});
 setInterval(()=>{if(!document.hidden)synchronize();},5000);synchronize();
}

export async function readChatBalance(){if(!connection)throw Error('Подключи сервер');return request(connection.url,'/api/chat/balance',connection.token);}
export async function sendChat(input){if(!connection)throw Error("Подключи сервер в настройках");await synchronize();if(pendingConflict)throw Error("Сначала разреши конфликт синхронизации, чтобы секретарь работал с актуальными данными");const endpoint=input.photos==='[]'&&!input.documents?.length&&input.model?'/api/chat/ahub':'/api/chat';
 let result;
 try{result=await request(connection.url,endpoint,connection.token,input);}catch(error){if(endpoint==='/api/chat/ahub'&&error.status===404)throw Error('Для A-hub обнови сервер Ритма до версии 0.9.0 или новее');throw error;}await synchronize();return result;}

export async function voiceRequest(action,input){if(!connection)throw Error('Подключи сервер в настройках');return request(connection.url,'/api/voice/'+action,connection.token,input);}
