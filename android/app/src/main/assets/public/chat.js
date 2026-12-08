import {speak,stopSpeech,voiceInput,voiceLabel,takeVoiceReply} from './voice.js';
export {speak,stopSpeech,voiceInput} from './voice.js';
import {esc,button} from './ui.js';
import {chatModels} from './chat-models.js';
import {readChatBalance} from './sync.js';
let model=localStorage.getItem('rhythm.chat.model') || chatModels[0].id;
let latestBalanceRequest=0;
let available=chatModels.map(m=>m.id);
export function selectChatModel(value){
 if(available.includes(value)){model=value;localStorage.setItem('rhythm.chat.model',model);}
}
const modelLabel=id=>chatModels.find(m=>m.id===id)?.name || id;
function modelOptions(){
 return available.map(id=>`<option value="${esc(id)}" ${id===model?'selected':''}>${esc(modelLabel(id))}</option>`).join('');
}
export async function refreshBalance(){
 const fields=[...document.querySelectorAll('[data-chat-balance]')];
 if(!fields.length)return;
 const sequence=++latestBalanceRequest;
 let label;
 try{
  const {remaining,models}=await readChatBalance();
  if(sequence!==latestBalanceRequest)return;
  available=models;
  if(!available.includes(model)&&available.length)selectChatModel(available[0]);
  label=remaining.toLocaleString('ru-RU')+' токенов осталось';
  for(const select of document.querySelectorAll('[data-chat-model]')){
   select.innerHTML=modelOptions();select.disabled=!available.length;
  }
 }catch{if(sequence!==latestBalanceRequest)return;label='Баланс недоступен';}
 for(const field of fields)field.textContent=label;
}
let messages=[];try{messages=JSON.parse(localStorage.getItem('rhythm.chat.v1')||'[]');}catch{}
let busy=false,proposal=null,draft='',attachments=[];
export function addChatFiles(files){
 if(busy)return;
 if(attachments.length+files.length>4)throw Error('В одном сообщении можно прикрепить до 4 файлов.');
 for(const file of files){
  if(file.type.startsWith('image/')){if(file.size>20000000)throw Error('Фото должно быть меньше 20 МБ.');}
  else if(file.type==='text/plain'&&file.size>65536)throw Error('Для TXT максимум 64 КБ.');
  else if(!['application/pdf','text/plain'].includes(file.type)||file.size>1500000||!file.size)throw Error('Выбери фото, PDF или TXT до 1,5 МБ для документа.');
 }
 attachments.push(...files);
}
export function removeChatFile(index){if(!busy)attachments.splice(index,1);}
function attachmentList(){
 return attachments.map((file,i)=>`<li><span>${esc(file.name)}</span>${button('×','chat-remove-file','text',`data-index="${i}" aria-label="Убрать ${esc(file.name)}"`)}</li>`).join('');
}
function documentData(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve({name:file.name,mimeType:file.type,data:String(reader.result).split(',')[1]});
  reader.onerror=()=>reject(Error('Не удалось прочитать '+file.name));
  reader.readAsDataURL(file);
 });
}
export const setChatDraft=value=>draft=value;
export const chatProposal=()=>proposal;
export function chatView(){return `<section class="secretary-chat" aria-label="Чат с секретарём"><header class="chat-heading"><div><h2>Секретарь</h2><small>Рядом с твоими делами</small></div>${button('Настройки','go-settings','text')}</header><div class="model-strip"><label>Модель для текста<select data-chat-model>${modelOptions()}</select></label><small data-chat-balance role="status">Получаем баланс…</small></div><div class="chat-messages" role="log" aria-live="polite">${messages.map(m=>`<article class="chat-bubble ${m.role==='user'?'from-user':'from-assistant'}"><small>${m.role==='user'?'Ты':'Секретарь'}</small><p>${esc(m.text)}</p>${m.files?.length?`<ul class="sent-files">${m.files.map(name=>`<li>${esc(name)}</li>`).join('')}</ul>`:''}${m.role==='assistant'?button('Озвучить','chat-speak','text',`data-text="${esc(m.text)}"`):''}</article>`).join('')||'<div class="chat-welcome"><span>ритм.</span><h3>Что у тебя на уме?</h3><p>Напиши, расскажи голосом или отправь фото.<br>Разберём дела и выберем ближайший шаг.</p></div>'}${busy?'<div class="chat-thinking" role="status">Секретарь думает…</div>':''}</div>${proposal?button('Посмотреть изменения','chat-proposal','secondary'):''}<form id="chat-form" class="chat-composer"><textarea name="message" id="chat-message" rows="2" maxlength="10000" ${busy?'disabled':''} placeholder="Напиши секретарю…" aria-label="Сообщение секретарю">${esc(draft)}</textarea><ul class="chat-files" aria-live="polite">${attachmentList()}</ul><div class="chat-compose-actions">${button("＋","chat-attach","chat-attach",busy?"disabled":'aria-label="Прикрепить фото, PDF или TXT"')}${button(voiceLabel(),'chat-voice','text',busy?'disabled':'')}${button('Стоп','chat-stop','text','aria-label="Остановить озвучивание"')}<button type="submit" class="btn primary chat-send" ${busy?'disabled':''} aria-label="Отправить сообщение">↑</button></div><p id="chat-error" class="error" role="alert"></p></form></section>`;}
export async function askSecretary(message,send,compress){
 if(busy)throw Error('Дождись ответа');
 if(!message&&!attachments.length)throw Error('Напиши сообщение или прикрепи файл.');
 busy=true;
 const files=attachments, originalDraft=draft;
 const outgoing={role:'user',text:message,files:files.map(file=>file.name)};
 draft='';attachments=[];messages.push(outgoing);
 try{
  const photos=[],documents=[];
  for(const file of files){
   if(file.type.startsWith('image/'))photos.push(await compress(file));
   else documents.push(await documentData(file));
  }
  const voiceReply=takeVoiceReply();
  const result=await send({message:message||'Кратко разбери прикреплённые материалы.',photos:JSON.stringify(photos),documents,model});
  messages.push({role:'assistant',text:result.reply});
  messages=messages.slice(-60);proposal=null;
  try{localStorage.setItem('rhythm.chat.v1',JSON.stringify(messages));}catch{/* The reply remains visible if browser storage is full. */}
  if(voiceReply)speak(result.reply).catch(error=>window.nativeVoiceError?.(error.message));
  return result;
 }catch(error){
  messages=messages.filter(item=>item!==outgoing);
  draft=originalDraft||message;attachments=files;
  throw error;
 }finally{busy=false;}
}
