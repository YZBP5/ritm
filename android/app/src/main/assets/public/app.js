import {addChatFiles,removeChatFile,refreshBalance,selectChatModel,chatView,askSecretary,chatProposal,setChatDraft,speak,stopSpeech,voiceInput} from './chat.js';
import {sendChat} from './sync.js';
import {conflictForm} from './sync-conflicts.js';
import {compressPhoto,photoPreview,workoutQuestion} from './photos.js';
import {MAX_PHOTOS} from './photos-validation.js';
import {focus,focusCard} from './views/focus.js';
import {startFocus,settleFocus,pauseFocus,focusSeconds} from './focus.js';
import {uid,localDate,collections,parseProposal,buildPrompt,validateState} from './core.js';
import {getState,mutate,commit,restore,undoImport,rawBackup,storageWarning} from './state.js';
import {esc,icon,button,modal,closeModal,toast,entityNames} from './ui.js';
import {recordForm,readRecord,updateIntervalPreview} from './forms.js';
import {today} from './views/today.js';
import {tasks} from './views/tasks.js';
import {notes} from './views/notes.js';
import {study} from './views/study.js';
import {shopping} from './views/shopping.js';
import {health} from './views/health.js';
import {gym} from './views/gym.js';
import {ai} from './views/ai.js';
import {settings} from './views/settings.js';
import {roadmap} from './views/roadmap.js';
import {shifts} from './views/shifts.js';
import {finance} from './views/finance.js';
import {login} from './views/login.js';
import {steps} from './views/steps.js';
import {widgets} from './views/widgets.js';
import {alarms} from './views/alarms.js';
import {buildWakeAlarms} from './wake-alarms.js';
import {guessCategory} from './finance.js';
import {addDays,shiftEnd,monday} from './calendar.js';
import {quickTask} from './quick-entry.js';
import {applyTheme} from './themes.js';
import {buildReminders} from './reminders.js';
import {initSync,connectionInfo,connectServer,disconnectServer,synchronize,syncConflict,resolveSyncConflict,syncRecovery} from './sync.js';

const routes=[['today','Календарь','calendar'],['notes','Заметки','notes'],['finance','Финансы','shopping'],['shifts','Смены','clock'],['shopping','Список покупок','shopping'],['tasks','Все задачи','tasks'],['study','Учёба','study'],['health','Самочувствие','health'],['gym','Зал','gym'],['ai','Секретарь','ai'],['roadmap','Доработки','roadmap'],['settings','Настройки','settings']];
routes.splice(4,0,['focus','Программирование','clock'],['alarms','Будильник','clock'],['steps','Шагомер','health'],['widgets','Виджеты','home']);
let route='today',taskFilter='active',shoppingFilter='active',query='',aiDraft='',pending=null;
let selectedDate=localDate(),shiftFilter='all';
let financeTab='entries';
let financeMonth=localDate().slice(0,7);
let widgetFeedbackTimer;
let noteActive, notePending=null, noteTimer, suppressRender=false;
let noteFilter='all',noteQuery='',noteUndo=[],noteRedo=[],lastNoteDraft=null;
function flushNote(){
 if(!notePending)return;const draft=notePending;notePending=null;clearTimeout(noteTimer);
 try{suppressRender=true;const id=commitRecord('note',{title:draft.title.trim()||draft.body.trim().split('\n')[0].slice(0,500)||'Без названия',body:draft.body,updatedAt:new Date().toISOString()},draft.id);noteActive=id;const editor=document.querySelector('#note-editor');if(editor)editor.dataset.id=id;const status=document.querySelector('#note-save-status');if(status)status.textContent='Сохранено';}catch(err){notePending=draft;toast('Не сохранено: '+err.message);}finally{suppressRender=false;}
}
function readNoteDraft(){return {id:document.querySelector('#note-editor')?.dataset.id||null,title:document.querySelector('#note-title')?.value||'',body:document.querySelector('#note-editor')?.value||''};}
function queueNote(){notePending=readNoteDraft();document.querySelector('#note-save-status').textContent='Сохраняю…';clearTimeout(noteTimer);noteTimer=setTimeout(flushNote,400);}
function insertNote(text){const el=document.querySelector('#note-editor');if(!el)return;noteUndo.push(readNoteDraft());noteRedo=[];el.setRangeText(text,el.selectionStart,el.selectionEnd,'end');el.focus();lastNoteDraft=readNoteDraft();queueNote();}
function restoreDraft(draft){document.querySelector('#note-title').value=draft.title;document.querySelector('#note-editor').value=draft.body;lastNoteDraft=readNoteDraft();queueNote();}
let aiResponse='',contextSelected=null;
const native=()=>window.RhythmNative;
if(native())document.documentElement.classList.add('native-app');
function stepStatus(){try{return JSON.parse(native()?.getSteps?.()||'{}');}catch{return {};}}
function readNativeSteps(){
 const sensor=stepStatus();if(!sensor.history?.length)return;
 const fresh=sensor.history.filter(day=>!getState().health.some(h=>h.id==='rhythm-steps-'+day.date&&h.steps===day.steps));
 if(fresh.length)mutate(s=>{for(const day of fresh){const id='rhythm-steps-'+day.date;let entry=s.health.find(h=>h.id===id);if(!entry){entry={id,date:day.date,source:'Ритм · датчик телефона'};s.health.push(entry);}entry.steps=day.steps;}});
}
function showDatePicker(month=selectedDate){
 const first=month.slice(0,7)+'-01',start=monday(first),date=new Date(first+'T12:00:00'),label=date.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
 const previous=new Date(date);previous.setMonth(previous.getMonth()-1);const next=new Date(date);next.setMonth(next.getMonth()+1);
 modal(`<h2>${label}</h2><div class="date-sheet-labels">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<span>${d}</span>`).join('')}</div><div class="date-sheet">${Array.from({length:42},(_,i)=>addDays(start,i)).map(d=>button(String(Number(d.slice(-2))),'select-date',d===selectedDate?'chosen':'text',`data-date="${d}" style="opacity:${d.slice(0,7)===first.slice(0,7)?1:.35}"`)).join('')}</div><div class="date-sheet-toolbar">${button('‹ Месяц','picker-month','secondary',`data-date="${localDate(previous)}"`)}${button('Сегодня','calendar-today','text')}${button('Месяц ›','picker-month','secondary',`data-date="${localDate(next)}"`)}</div>`);
}
function captureAI(){if(route==='ai'){aiDraft=document.querySelector('#ai-question')?.value||'';aiResponse=document.querySelector('#ai-json')?.value||'';contextSelected=[...document.querySelectorAll('input[name="context"]:checked')].map(x=>x.value);}}
function refreshChat(){const panel=document.querySelector('#secretary-panel');const chat=panel.open?document.querySelector('#secretary-panel-content'):route==='ai'?document.querySelector('#content'):null;if(chat){const current=chat.querySelector('.secretary-chat');if(current)current.outerHTML=chatView();else chat.innerHTML=chatView();const log=chat.querySelector('.chat-messages');if(log){log.scrollTop=log.scrollHeight;void refreshBalance();}}}
function closeSecretary(){const panel=document.querySelector('#secretary-panel');panel.close();panel.querySelector('#secretary-panel-content').innerHTML='';document.querySelector('#secretary-launcher').setAttribute('aria-expanded','false');}
function openSecretary(){if(route==='ai'){document.querySelector('#chat-message')?.focus();return;}flushNote();const panel=document.querySelector('#secretary-panel');document.querySelector('#secretary-panel-content').innerHTML=chatView();panel.showModal();document.querySelector('#secretary-launcher').setAttribute('aria-expanded','true');const log=panel.querySelector('.chat-messages');if(log){log.scrollTop=log.scrollHeight;void refreshBalance();}}
function render(){
 flushNote();
 const s=getState();
 applyTheme(s.settings.theme);
 const needsLogin=!connectionInfo().connected&&!localStorage.getItem('rhythm.skip-login');
 document.body.classList.toggle('login-mode',needsLogin);
 document.body.classList.toggle('secretary-page',route==='ai'&&!needsLogin);
 document.querySelector('#secretary-launcher').hidden=needsLogin||route==='ai';
 if(needsLogin){document.querySelector('#content').innerHTML=login(connectionInfo().url);return;}
 document.body.classList.toggle('editing-note',route==='notes'&&noteActive!==undefined);
 const navLink=([key,title,i])=>`<a href="#${key}" class="nav-item ${route===key?'active':''}">${icon(i)}<span>${title}</span></a>`;
 document.querySelector('#sidebar').innerHTML=`<a class="brand" href="#today">ритм<span>.</span></a><nav>${routes.slice(0,4).map(navLink).join('')}<details ${!routes.slice(0,4).some(r=>r[0]===route)?'open':''}><summary>Ещё</summary>${routes.slice(4).map(navLink).join('')}</details></nav>`;
 const current=routes.find(r=>r[0]===route);
 document.querySelector('#header').innerHTML=`<a class="mobile-brand" href="#today">ритм.</a><h1>${current[1]}</h1><button id="sync-status" type="button" class="btn text connection-status" data-action="sync-conflicts">${esc(connectionInfo().status)}</button><div class="header-actions">${button('+','quick','secondary','aria-label="Добавить запись"')}${button(icon('settings'),'go-settings','text','aria-label="Настройки"')}</div>`;
 let diagnostics={};try{diagnostics=JSON.parse(native()?.reminderStatus?.()||'{}');}catch{}
 const views={focus:()=>focus(s),today:()=>today(s,selectedDate)+(selectedDate===localDate()?focusCard(s):''),tasks:()=>tasks(s,taskFilter,query),notes:()=>notes(s,noteActive,noteFilter,noteQuery),study:()=>study(s,selectedDate),shopping:()=>shopping(s,shoppingFilter),health:()=>health(s),gym:()=>gym(s),ai:()=>ai(s,aiDraft,connectionInfo()),settings:()=>settings(s,connectionInfo(),diagnostics),roadmap:()=>roadmap(s),shifts:()=>shifts(s,shiftFilter),finance:()=>finance(s,financeMonth,financeTab),steps:()=>steps(s,stepStatus()),widgets:()=>widgets({android:!!native(),canPin:!!native()?.pinWidget}),alarms:()=>alarms(s)};
 document.querySelector('#content').innerHTML=(storageWarning?`<div class="notice error">${esc(storageWarning)}</div>`:'')+views[route]();
 document.querySelector('#mobile-nav').innerHTML=[['today','Календарь','calendar'],['notes','Заметки','notes'],['finance','Финансы','shopping'],['alarms','Будильник','clock'],['more','Ещё','settings']].map(([key,title,i])=>`<button data-action="${key==='more'?'more':'go-'+key}" class="${route===key?'active':''}">${icon(i)}<span>${title}</span></button>`).join('');
 if(route==='notes'&&noteActive!==undefined)lastNoteDraft=readNoteDraft();
 if(route==='ai'&&document.querySelector('#ai-json')){
  document.querySelector('#ai-json').value=aiResponse;
  if(contextSelected)document.querySelectorAll('input[name="context"]').forEach(el=>el.checked=contextSelected.includes(el.value));
 }
 const log=document.querySelector('#content .chat-messages');if(log){log.scrollTop=log.scrollHeight;void refreshBalance();}
 updateTimer();
}
function navigate(next){closeSecretary();captureAI();route=routes.some(r=>r[0]===next)?next:'today';location.hash=route;render();window.scrollTo(0,0);}
function edit(entity,id,defaults={}){const item=id?getState()[collections[entity]].find(x=>x.id===id):entity==='health'?(getState().health.find(h=>h.date===localDate())||defaults):{...(['task','shift','lesson','workout'].includes(entity)?{date:selectedDate}:{}),...defaults};if(!item)return;modal(recordForm(entity,item,getState().settings));updateIntervalPreview();}
function askPurchaseAmount(item){
 if(!item.lastPurchaseId){mutate(s=>s.shopping.find(i=>i.id===item.id).lastPurchaseId=uid());item=getState().shopping.find(i=>i.id===item.id);}
 modal(`<h2>${esc(item.name)}</h2><form id="purchase-form" data-id="${esc(item.id)}"><label class="field"><span>Сколько заплатил за всё, ₽?</span><input name="amount" type="number" min="0.01" max="10000000" step="0.01" required autofocus></label><label class="checkbox-field"><input type="checkbox" name="impulse">Спонтанная покупка</label><details><summary>Когда купил</summary><input type="date" name="date" value="${localDate()}" required></details><div class="form-actions">${button('Пока без суммы','close','text')}<button type="submit" class="btn primary">Записать расход</button></div></form>`);
}
function recordPurchase(item,amount,impulse=false,date=localDate()){const id='purchase-'+item.lastPurchaseId;if(getState().transactions.some(t=>t.id===id))return;mutate(s=>s.transactions.push({id,title:item.name,date,amount,direction:'expense',category:item.category||'Другое',source:'shopping',sourceId:item.id,impulse,createdAt:new Date().toISOString()}));}
function commitRecord(entity,data,id){
 const s=getState();const old=id?s[collections[entity]].find(x=>x.id===id):null;
 if(entity==='task'&&data.title&&!data.time&&!data.end){const parsed=quickTask(data.title,data.date||selectedDate);if(parsed.time)Object.assign(data,parsed);}
 if(entity==='alarm'&&!data.daily){const at=new Date(`${data.date}T${data.time}:00`);if(at.getTime()<=Date.now()){data.date=localDate();if(new Date(`${data.date}T${data.time}:00`).getTime()<=Date.now())data.date=addDays(data.date,1);}}
 if(entity==='health'&&!id){const existing=s.health.find(h=>h.date===data.date);if(existing){id=existing.id;}}
 const proposal={schema_version:1,import_id:uid(),base_revision:s.revision,operations:[{action:id?'update':'add',entity,...(id?{id}:{}),data}]};
 // Use the same schema for forms and AI import. Manual edits don't create AI history.
 const next=parseProposal(JSON.stringify(proposal),s).state;next.imports=s.imports;commit(next);return id||next[collections[entity]].at(-1).id;
}
async function copy(text){
 if(native()){native().copyText(text);toast('Скопировано');return;}
 try{await navigator.clipboard.writeText(text);toast('Скопировано');}catch{modal(`<h2>Скопируй текст</h2><textarea class="copy-area" readonly>${esc(text)}</textarea><p>Выдели текст и скопируй его вручную.</p>`);document.querySelector('.copy-area').select();}
}
function makePrompt(){captureAI();return buildPrompt(getState(),aiDraft,contextSelected||[]);}
function discuss(text){aiDraft=text;aiResponse='';navigate('ai');toast('Запрос подготовлен. Скопируй его в выбранную нейросеть.');}
function helpStart(task){modal(`<div class="eyebrow">ДАВАЙ БЕЗ ДАВЛЕНИЯ</div><h2>Что сейчас мешает?</h2><p>Можно начать с самого маленького действия. Не обязательно заканчивать всё сразу.</p><div class="choice-list">${['Не могу начать','Не понимаю задание','Слишком много дел','Устал и нет сил','Боюсь сделать плохо'].map(t=>button(t,'start-reason','secondary',`data-reason="${esc(t)}"`)).join('')}</div><div class="notice">${task?esc(task):'Выбери одну задачу. Открой нужный файл или положи перед собой тетрадь.'}</div><div class="button-row">${button('Просто начать 5 минут','focus-start','primary','data-minutes="5"')}</div>`);}
function applyQuiet(date,settings){
 const minutes=date.getHours()*60+date.getMinutes(),[sh,sm]=settings.quietStart.split(':').map(Number),[eh,em]=settings.quietEnd.split(':').map(Number),start=sh*60+sm,end=eh*60+em;
 const quiet=start!==end&&(start<end?minutes>=start&&minutes<end:minutes>=start||minutes<end);
 if(quiet){if(start>end&&minutes>=start)date.setDate(date.getDate()+1);date.setHours(eh,em,0,0);}return date;
}
function syncReminders(){
 if(!native())return;
 try{native().scheduleReminders(JSON.stringify(buildReminders(getState())));}catch{toast('Не удалось обновить напоминания');}
 try{native().scheduleWakeAlarms?.(JSON.stringify(buildWakeAlarms(getState())));native().cacheDashboard?.(JSON.stringify(getState()));}catch{}
}
window.nativeNotificationPermission=(allowed)=>{mutate(s=>s.settings.notifications=!!allowed);toast(allowed?'Уведомления разрешены':'Уведомления не разрешены в настройках Android');};
window.exitNoteEditor=()=>{flushNote();noteActive=undefined;document.activeElement?.blur();navigate('notes');};
window.handleNativeBack=()=>{if(document.querySelector('#secretary-panel').open)closeSecretary();else if(document.querySelector('#modal').open)closeModal();else if(route==='notes'&&noteActive!==undefined)window.exitNoteEditor();else if(route!=='today')navigate('today');else native()?.closeApp();};
window.nativeFileResult=(ok)=>toast(ok?'Резервная копия сохранена':'Сохранение отменено или не удалось');
function updateTimer(){
 const s=getState(),f=s.focus,end=f?.end,el=document.querySelector('#timer-display');
 const seconds=focusSeconds(s),progress=document.querySelector('#focus-progress'),meter=document.querySelector('#focus-meter');
 if(progress)progress.textContent=Math.floor(seconds/60)+' из 60 минут';if(meter)meter.value=Math.min(3600,seconds);
 if(f?.programming&&!f.start){if(el)el.textContent=Math.ceil(f.remaining/60000)+':00';return;}
 if(end){const remaining=Math.max(0,Math.ceil((end-Date.now())/1000));if(el)el.textContent=`${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`;if(!remaining){mutate(s=>settleFocus(s));toast('Время фокуса закончилось. Сделай паузу.');}}
}
setInterval(updateTimer,1000);

document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;
 try{
  flushNote();
  if(a.startsWith('go-')){closeModal();navigate(a.slice(3));}
  else if(a==='skip-login'){localStorage.setItem('rhythm.skip-login','1');render();}
  else if(a==='add-note'||a==='new-note'){noteActive=null;noteUndo=[];noteRedo=[];closeModal();navigate('notes');document.querySelector('#note-title')?.focus();}
  else if(a==='select-note'){noteActive=el.dataset.id;noteUndo=[];noteRedo=[];render();}
  else if(a==='notes-back')window.exitNoteEditor();
  else if(a==='alarm-toggle')mutate(s=>{const alarm=s.alarms.find(a=>a.id===el.dataset.id);alarm.enabled=alarm.enabled===false;if(alarm.enabled&&!alarm.daily&&new Date(`${alarm.date}T${alarm.time}:00`).getTime()<=Date.now()){alarm.date=localDate();if(new Date(`${alarm.date}T${alarm.time}:00`).getTime()<=Date.now())alarm.date=addDays(alarm.date,1);}});
  else if(a==='note-filter'){noteFilter=el.dataset.value;render();}
  else if(a==='note-pin')mutate(s=>{const n=s.notes.find(n=>n.id===el.dataset.id);n.pinned=!n.pinned;});
  else if(a==='note-checklist')insertNote('☐ ');
  else if(a==='note-bullet')insertNote('• ');
  else if(a==='note-font'){const editor=document.querySelector('#note-editor');editor.style.fontSize=editor.style.fontSize==='21px'?'17px':'21px';editor.focus();}
  else if(a==='note-undo'&&noteUndo.length){noteRedo.push(readNoteDraft());restoreDraft(noteUndo.pop());}
  else if(a==='note-redo'&&noteRedo.length){noteUndo.push(readNoteDraft());restoreDraft(noteRedo.pop());}
  else if(a==='set-theme')mutate(s=>s.settings.theme=el.dataset.value);
  else if(a==='departure-mark'){mutate(s=>s.departures[selectedDate]=el.dataset.value);native()?.setDeparture?.(selectedDate,el.dataset.value);}
  else if(a==='exact-alarms')native()?.requestExactAlarms?.();
  else if(a==='notification-settings')native()?.openNotificationSettings?.();
  else if(a==='test-notification'){if(native())native().testNotification();else toast('Проверка доступна в Android-приложении');}
  else if(a==='secretary-open')openSecretary();
  else if(a==='secretary-close')closeSecretary();
  else if(a==='secretary-full'){closeSecretary();navigate('ai');}
  else if(a==='chat-speak'){toast('Готовлю голос Gemini…');await speak(el.dataset.text);}
  else if(a==='chat-attach')document.querySelector(el.closest('#secretary-panel')?'#panel-file-picker':'#chat-file-picker').click();
  else if(a==='chat-remove-file'){removeChatFile(Number(el.dataset.index));refreshChat();}
  else if(a==='chat-voice-settings'){if(native()?.voiceSettings)native().voiceSettings();else toast('Выбери русский голос в настройках устройства');}
  else if(a==='chat-stop')stopSpeech();
  else if(a==='chat-voice')voiceInput(text=>{const input=(document.querySelector('#secretary-panel').open?document.querySelector('#secretary-panel'):document.querySelector('#content')).querySelector('#chat-message');if(input){input.value=text;setChatDraft(text);input.form.requestSubmit();}},text=>toast(text));
  else if(a==='chat-proposal'){if(route!=='ai')navigate('ai');aiResponse=JSON.stringify(chatProposal());document.querySelector('#ai-json').value=aiResponse;document.querySelector('[data-action="preview-import"]').click();}
  else if(a==='sync-conflicts'){await synchronize();if(syncConflict())modal(conflictForm(syncConflict()));else toast(connectionInfo().status);}
  else if(a==='export-sync-recovery'){const text=await syncRecovery();if(!text)throw Error('Копия конфликта пока не создана');const name='rhythm-conflict-'+localDate()+'.json';if(native())native().exportBackup(name,text);else{const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
  else if(a==='sync-now'){await synchronize();toast(connectionInfo().status);}
  else if(a==='disconnect-server'){await disconnectServer();localStorage.removeItem('rhythm.skip-login');render();}
  else if(a==='select-date'){selectedDate=el.dataset.date;closeModal();render();}
  else if(a==='finance-tab'){financeTab=el.dataset.tab;render();}
  else if(a==='calendar-picker')showDatePicker();
  else if(a==='picker-month')showDatePicker(el.dataset.date);
  else if(a==='steps-start'){if(native()){native().startSteps();setTimeout(()=>{readNativeSteps();render();},600);}else toast('Шагомер работает в Android-приложении');}
  else if(a==='steps-stop'){native()?.stopSteps?.();render();}
  else if(a==='widget-today'||a==='widget-steps'||a==='widget-focus'){
   modal('<h2>Добавление виджета</h2><p id="widget-dialog-status">Передаю запрос рабочему столу Android…</p>');
   if(native()?.pinWidget){native().pinWidget(a==='widget-focus'?'focus':a==='widget-steps'?'steps':'today');widgetFeedbackTimer=setTimeout(()=>{const status=document.querySelector('#widget-dialog-status');if(status)status.textContent='Подтверди добавление в окне Android. Если окно не появилось, рабочий стол может не поддерживать добавление из приложения: удерживай свободное место на рабочем столе → Виджеты → Ритм.';},4000);}
   else window.nativeWidgetResult(native()?'old-version':'browser');
  }
  else if(a==='open-home')native()?.openHome?.();
  else if(a==='steps-background'){if(native()?.requestBackgroundSteps)native().requestBackgroundSteps();else toast('Обнови Android-приложение до 0.5');}
  else if(a==='test-wake-alarm'){if(native()){native().testWakeAlarm();toast('Будильник прозвучит через 10 секунд');}else toast('Будильник работает в Android-приложении');}
  else if(a==='full-screen-alarm')native()?.requestFullScreenAlarm?.();
  else if(a==='system-clock'){if(native())native().openClock('09:00','Пора вставать');else toast('Часы доступны на телефоне');}
  else if(a==='calendar-prev'||a==='calendar-next'){selectedDate=addDays(selectedDate,a==='calendar-prev'?-7:7);render();}
  else if(a==='calendar-today'){selectedDate=localDate();closeModal();render();}
  else if(a==='add-calendar-task')edit('task',null,{date:selectedDate});
  else if(a==='add-dated-lesson')edit('lesson',null,{date:selectedDate});
  else if(a==='shift-filter'){shiftFilter=el.dataset.value;render();}
  else if(a==='toggle-paid')mutate(s=>{const w=s.shifts.find(x=>x.id===el.dataset.id);w.paid=!w.paid;w.paidDate=w.paid?localDate():'';});
  else if(a.startsWith('add-')&&collections[a.slice(4)])edit(a.slice(4));
  else if(a==='edit')edit(el.dataset.entity,el.dataset.id);
  else if(a==='close')closeModal();
  else if(a==='quick')modal(`<h2>Добавить</h2><div class="choice-list">${[['task','Дело'],['note','Заметка'],['shopping','Покупка'],['shift','Смена'],['health','Самочувствие'],['workout','Тренировка']].map(([v,t])=>button(t,'add-'+v,'secondary')).join('')}</div>`);
  else if(a==='more')modal(`<h2>Моё пространство</h2><div class="choice-list">${routes.map(([v,t,i])=>button(icon(i)+' '+t,'go-'+v,'secondary')).join('')}</div>`);
  else if(a==='toggle'){
   mutate(s=>{const item=s[el.dataset.entity].find(x=>x.id===el.dataset.id);if(item){item.done=!item.done;if(el.dataset.entity==='shopping'&&item.done)item.lastPurchaseId=uid();}});
   if(el.dataset.entity==='shopping'){const item=getState().shopping.find(x=>x.id===el.dataset.id);if(item.done){if(Number(item.price)>0)recordPurchase(item,Number(item.price));else askPurchaseAmount(item);}}
  }
  else if(a==='purchase-amount')askPurchaseAmount(getState().shopping.find(i=>i.id===el.dataset.id));
  else if(a==='add-income')edit('transaction',null,{direction:'income',category:'Другое'});
  else if(a==='add-sleep')edit('task',null,{title:'Сон',time:'21:00',end:'09:00',category:'Здоровье'});
  else if(a==='set-budget')modal(`<h2>Лимит расходов на месяц</h2><form id="budget-form"><input name="amount" type="number" min="0" max="10000000" step="0.01" value="${getState().settings.monthlyBudget||''}" placeholder="Сумма, ₽" required><div class="form-actions"><button type="submit" class="btn primary">Сохранить</button></div></form>`);
  else if(a==='delete-record'){
   const entity=el.dataset.entity,id=el.dataset.id;
   modal(`<h2>Удалить запись?</h2><p>Запись будет удалена из ${esc(entityNames[entity].toLowerCase())}. Сохрани нужную информацию перед удалением.</p>${button('Удалить','confirm-delete','danger',`data-entity="${entity}" data-id="${esc(id)}"`)} ${button('Отмена','close','secondary')}`);
  }
  else if(a==='confirm-delete'){mutate(s=>s[collections[el.dataset.entity]]=s[collections[el.dataset.entity]].filter(x=>x.id!==el.dataset.id));closeModal();toast('Запись удалена');}
  else if(a==='task-filter'){taskFilter=el.dataset.value;render();}
  else if(a==='shopping-filter'){shoppingFilter=el.dataset.value;render();}
  else if(a==='set-week')mutate(s=>s.settings.week=el.dataset.value);
  else if(a==='add-homework')edit('task',null,{category:'Учёба'});
  else if(a==='add-idea')edit('note',null,{tag:'Идея',title:'Идея для приложения'});
  else if(a==='note-to-task'){const n=getState().notes.find(x=>x.id===el.dataset.id);edit('task',null,{title:n.title,firstStep:n.body?.slice(0,500)||''});}
  else if(a==='copy-shopping'){const items=getState().shopping.filter(i=>!i.done&&i.method==='Онлайн');if(!items.length)toast('Нет покупок с пометкой «Онлайн»');else await copy('Онлайн-заказ:\n'+items.map(i=>`□ ${i.name}${i.quantity?' — '+i.quantity:''}${i.urgent?' (срочно)':''}`).join('\n'));}
  else if(a==='discuss-plan')discuss('Помоги составить реалистичный план: 2–3 главных дела, отдых и запас времени. Сначала уточни мои обязательства.');
  else if(a==='schedule-ai')discuss('Помоги обновить расписание группы 402-ИС-23 по конкретным датам. Не повторяй недели, учитывай замены и отмены. Не меняй другие группы.');
  else if(a==='shopping-ai')discuss('Помоги собрать покупки заранее онлайн. Уточни запасы, бюджет, количество и срочность. Цены не придумывай.');
  else if(a==='gym-help'){closeModal();discuss('Мне не хочется идти в зал с другом. Помоги разобраться, что мешает, и выбрать небольшой первый шаг. Не придумывай время встречи.');}
  else if(a==='remove-photo'){const input=document.querySelector('#record-form input[name=photos]');const photos=JSON.parse(input.value);photos.splice(Number(el.dataset.index),1);input.value=JSON.stringify(photos);document.querySelector('#photo-preview').innerHTML=photoPreview(photos);}
  else if(a==='gym-progress'){const w=getState().workouts.find(x=>x.id===el.dataset.id);contextSelected=['workouts','health','tasks'];discuss(workoutQuestion(w));}
  else if(a==='gym-bag'){const w=getState().workouts.find(x=>x.id===el.dataset.id);edit('task',null,{title:'Собрать сумку в зал',date:w.date,category:'Здоровье',duration:5,firstStep:'Положить форму, обувь и воду'});}
  else if(a==='help-start')helpStart();
  else if(a==='start-reason'){closeModal();discuss(`${el.dataset.reason}. Помоги выбрать одну задачу и первый шаг на 2–5 минут. Сначала уточни, за что я пытаюсь взяться.`);}
  else if(a==='programming-start'){mutate(s=>startFocus(s));}
  else if(a==='programming-stop'){mutate(s=>settleFocus(s));}
  else if(a==='programming-pause'){mutate(s=>pauseFocus(s));}
  else if(a==='course-topic')mutate(s=>s.courseProgress[el.dataset.index]=!s.courseProgress[el.dataset.index]);
  else if(a==='focus-start'){if(getState().focus)throw Error('Сначала останови текущий таймер');mutate(s=>s.focus={end:Date.now()+Number(el.dataset.minutes)*60000});closeModal();if(route!=='tasks')navigate('tasks');toast('Таймер запущен. Достаточно одного маленького шага.');}
  else if(a==='focus-stop'){mutate(s=>settleFocus(s));render();toast('Таймер остановлен');}
  else if(a==='review')modal(`<h2>Итог · ${selectedDate}</h2><form id="review-form"><textarea name="review" rows="7" maxlength="10000" placeholder="Как прошёл день?">${esc(getState().review[selectedDate]||'')}</textarea><button class="btn primary" type="submit">Сохранить</button></form>`);
  else if(a==='roadmap-priority')mutate(s=>s.roadmap[el.dataset.id]=!s.roadmap[el.dataset.id]);
  else if(a==='copy-prompt')await copy(makePrompt());
  else if(a==='show-prompt'){document.querySelector('#prompt-preview').innerHTML=`<details open><summary>Готовый контекст</summary><pre>${esc(makePrompt())}</pre></details>`;}
  else if(a==='preview-import'){
   try{captureAI();pending=parseProposal(aiResponse,getState());modal(`<div class="eyebrow">ПЕРЕД ПРИМЕНЕНИЕМ</div><h2>${pending.changes.length} изменений</h2><p>${esc(pending.summary)}</p><div class="change-list">${pending.changes.map(c=>`<div class="change"><span class="tag ${c.action==='Удалить'?'peach':''}">${c.action} · ${entityNames[c.entity]}</span><h3>${esc(c.label)}</h3>${c.before?`<details><summary>Было</summary><pre>${esc(JSON.stringify(c.before,null,2))}</pre></details>`:''}<pre>${esc(JSON.stringify(c.data,null,2))}</pre></div>`).join('')}</div><div class="form-actions">${button('Отмена','close','secondary')}${button('Применить изменения','apply-import')}</div>`);}catch(err){document.querySelector('#import-error').textContent=err.message;pending=null;}
  }
  else if(a==='apply-import'){
   if(!pending)throw Error('Сначала проверь ответ');
   const checked=parseProposal(aiResponse,getState());commit(checked.state,{undo:true});pending=null;aiResponse='';closeModal();render();toast('Изменения применены');
  }
  else if(a==='undo-import')modal(`<h2>Вернуться к точке до импорта?</h2><p>Будет восстановлено состояние перед последним импортом или восстановлением копии. Более поздние ручные изменения тоже отменятся.</p>${button('Восстановить предыдущее состояние','confirm-undo')} ${button('Оставить как есть','close','secondary')}`);
  else if(a==='confirm-undo'){undoImport();closeModal();toast('Предыдущее состояние восстановлено');}
  else if(a==='export-backup'){
   const text=storageWarning?rawBackup():JSON.stringify(getState(),null,2),name='rhythm-backup-'+localDate()+'.json';
   if(native())native().exportBackup(name,text);else{const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }
  else if(a==='choose-backup')document.querySelector('#backup-file').click();
  else if(a==='confirm-restore'){restore(pending);pending=null;closeModal();toast('Данные восстановлены');}
  else if(a==='enable-notifications'){if(native())native().requestNotifications();else toast('Локальные напоминания доступны в Android-приложении.');}
  else if(a==='secretary-proactive-toggle')mutate(s=>s.settings.secretaryProactive=s.settings.secretaryProactive===false);
  else if(a==='disable-notifications'){mutate(s=>s.settings.notifications=false);toast('Напоминания выключены');}
 }catch(err){toast(err.message||'Не удалось выполнить действие');}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const form=e.target;
 try{
  if(form.id==='chat-form'){const submit=form.querySelector('button[type=submit]');submit.disabled=true;submit.textContent='Секретарь думает…';try{const answer=askSecretary(form.elements.message.value.trim(),sendChat,compressPhoto);refreshChat();await answer;refreshChat();}catch(error){refreshChat();const box=(document.querySelector('#secretary-panel').open?document.querySelector('#secretary-panel'):document.querySelector('#content')).querySelector('#chat-error');if(box)box.textContent=error.message;}finally{submit.disabled=false;}}
  else if(form.id==='quick-task-form'){commitRecord('task',quickTask(form.elements.title.value,selectedDate),null);document.querySelector('#quick-task-form input')?.focus();}
  else if(form.id==='quick-shopping-form'){commitRecord('shopping',{name:form.elements.name.value.trim(),method:'Онлайн'},null);document.querySelector('#quick-shopping-form input')?.focus();}
  else if(form.id==='expense-form'){const title=form.elements.title.value.trim();commitRecord('transaction',{title,amount:Number(form.elements.amount.value),date:localDate(),direction:'expense',category:guessCategory(title),source:'manual'},null);document.querySelector('#expense-form input')?.focus();}
  else if(form.id==='purchase-form'){recordPurchase(getState().shopping.find(i=>i.id===form.dataset.id),Number(form.elements.amount.value),form.elements.impulse.checked,form.elements.date.value);closeModal();toast('Расход записан');}
  else if(form.id==='savings-form'){const keys=financeTab==='funds'?['available']:['saved','rate'];const values=Object.fromEntries(keys.map(k=>[k,Number(form.elements[k].value)]));mutate(s=>Object.assign(s.savings,values));toast('Остатки сохранены');}
  else if(form.id==='budget-form'){mutate(s=>s.settings.monthlyBudget=Number(form.elements.amount.value));closeModal();}
  else if(form.id==='record-form'){commitRecord(form.dataset.entity,readRecord(form),form.dataset.id);closeModal();toast('Сохранено');}
  else if(form.id==='review-form'){const text=form.elements.review.value;mutate(s=>s.review[selectedDate]=text);closeModal();toast('Сохранено');}
  else if(form.id==='settings-form'){
   const fd=new FormData(form),goal=Number(fd.get('stepGoal'));
   if(!Number.isInteger(goal)||goal<1||goal>100000)throw Error('Цель шагов: целое число от 1 до 100000');
   mutate(s=>Object.assign(s.settings,{name:String(fd.get('name')).trim(),group:String(fd.get('group')).trim(),commuteMinutes:Number(fd.get('commuteMinutes')),departureBuffer:Number(fd.get('departureBuffer')),stepGoal:goal,tone:fd.get('tone')}));toast('Настройки сохранены');
  }
  else if(form.id==='sync-conflict-form'){const conflict=syncConflict();if(!conflict)throw Error('Конфликт уже изменился');const choices=Object.fromEntries(conflict.paths.map((path,i)=>[path,form.elements['choice-'+i].value]));const submit=form.querySelector('button[type=submit]');submit.disabled=true;try{await resolveSyncConflict(choices);closeModal();render();toast('Правки объединены. Обе исходные копии сохранены.');}finally{submit.disabled=false;}}
  else if(form.id==='connect-form'){const submit=form.querySelector('button[type="submit"]');submit.disabled=true;try{await connectServer(form.elements.server.value,form.elements.username.value,form.elements.password.value);localStorage.removeItem('rhythm.skip-login');render();toast(connectionInfo().status);}finally{submit.disabled=false;}}
 }catch(err){const box=document.querySelector('#form-error');if(box)box.textContent=err.message;else toast(err.message);}
});
document.addEventListener('input',e=>{
 if(e.target.id==='chat-message')setChatDraft(e.target.value);
 if(e.target.closest('#record-form'))updateIntervalPreview();
 if(['note-editor','note-title'].includes(e.target.id)){if(lastNoteDraft)noteUndo.push(lastNoteDraft);if(noteUndo.length>100)noteUndo.shift();noteRedo=[];lastNoteDraft=readNoteDraft();queueNote();}
 if(e.target.id==='note-search'){const pos=e.target.selectionStart;noteQuery=e.target.value;render();const search=document.querySelector('#note-search');search.focus();search.setSelectionRange(pos,pos);}
 if(e.target.id==='task-search'){const pos=e.target.selectionStart;query=e.target.value;render();const input=document.querySelector('#task-search');input.focus();input.setSelectionRange(pos,pos);}
 if(e.target.id==='ai-question')aiDraft=e.target.value;
 if(e.target.id==='ai-json')aiResponse=e.target.value;
});
document.addEventListener('change',async e=>{
 if(e.target.id==='finance-month'&&e.target.value){financeMonth=e.target.value;render();return;}
 if(e.target.id==='calendar-date'&&e.target.value){selectedDate=e.target.value;render();return;}
 if(['chat-file-picker','panel-file-picker'].includes(e.target.id)){
  try{addChatFiles([...e.target.files]);refreshChat();}catch(error){const form=document.querySelector("#secretary-panel[open] #chat-form")||document.querySelector("#content #chat-form");if(form)form.querySelector(".error").textContent=error.message;}finally{e.target.value='';}return;
 }
 if(e.target.matches('[data-chat-model]')){selectChatModel(e.target.value);return;}
 if(e.target.id==='record-photos'){const form=e.target.closest('form'),save=form.querySelector('button[type=submit]'),input=form.elements.photos,status=form.querySelector('#photo-status');save.disabled=true;try{const files=[...e.target.files],photos=JSON.parse(input.value);if(photos.length+files.length>MAX_PHOTOS)throw Error('Можно прикрепить до 4 фото');status.textContent='Подготовка фото…';for(const file of files)photos.push(await compressPhoto(file));input.value=JSON.stringify(photos);form.querySelector('#photo-preview').innerHTML=photoPreview(photos);status.textContent='Фото готовы. Нажми Сохранить. Без API распознавание не выполняется.';}catch(err){status.textContent=err.message;}finally{save.disabled=false;e.target.value='';}return;}
 if(e.target.id!=='backup-file')return;
 try{const file=e.target.files[0];if(!file)return;if(file.size>10000000)throw Error('Копия больше 10 МБ');pending=validateState(JSON.parse(await file.text()));modal(`<h2>Восстановить резервную копию?</h2><p>Текущие данные будут заменены. В копии: ${pending.tasks.length} задач, ${pending.notes.length} заметок, ${pending.lessons.length} пар, ${pending.shopping.length} покупок, ${pending.health.length} отметок здоровья и ${pending.workouts.length} тренировок.</p><div class="notice">Перед восстановлением рекомендуется сохранить текущую копию.</div>${button('Заменить данные','confirm-restore')} ${button('Отмена','close','secondary')}`);}catch(err){toast('Не удалось прочитать копию: '+err.message);}
 e.target.value='';
});
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(next!==route)navigate(next);});
window.addEventListener('rhythm-change',()=>{
 const focused=document.activeElement;
 const editing=route==='notes'&&['note-title','note-editor'].includes(focused?.id);
 if(!suppressRender&&!editing){captureAI();render();}else applyTheme(getState().settings.theme);
 syncReminders();
});
window.addEventListener('rhythm-before-sync',flushNote);
document.addEventListener('visibilitychange',()=>{flushNote();if(!document.hidden){readNativeDepartures();captureAI();render();syncReminders();}});
window.addEventListener('pagehide',flushNote);
document.querySelector('#modal').addEventListener('click',e=>{if(e.target===e.currentTarget)closeModal();});
function readNativeDepartures(){try{const marks=JSON.parse(native()?.consumeDepartureMarks?.()||'{}');if(Object.keys(marks).length)mutate(s=>Object.assign(s.departures,marks));}catch{}}
readNativeDepartures();navigate(location.hash.slice(1)||'today');syncReminders();
initSync();
window.nativeStepsUpdated=()=>{readNativeSteps();if(route==='steps')render();};
window.nativeWidgetResult=status=>{
 if(status!=='requested')clearTimeout(widgetFeedbackTimer);
 const messages={requested:'Запрос принят Android. Подтверди виджет в системном окне.',unsupported:'Этот рабочий стол не поддерживает добавление из приложения. Удерживай свободное место на рабочем столе → Виджеты → Ритм.',error:'Android не смог открыть добавление виджета. Добавь его через меню рабочего стола: Виджеты → Ритм.','old-version':'В установленной версии нет поддержки виджетов. Обнови APK до 0.5.',browser:'Сейчас открыт браузер. Виджеты доступны только в установленном Android-приложении.'};
 modal(`<h2>Добавление виджета</h2><p id="widget-dialog-status">${messages[status]||messages.error}</p><div class="button-row">${native()?.openHome?button('Открыть рабочий стол','open-home','secondary'):''}${button('Понятно','close','primary')}</div>`);
};
setInterval(()=>{if(!document.hidden){readNativeSteps();if(route==='steps')render();}},10000);
if(native()&&!localStorage.getItem('rhythm.reminder-upgrade.v3')){localStorage.setItem('rhythm.reminder-upgrade.v3','1');mutate(s=>s.settings.notifications=true);native().requestNotifications();}
window.addEventListener('rhythm-sync-status',()=>{const el=document.querySelector('#sync-status');if(el)el.textContent=connectionInfo().status;});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>applyTheme(getState().settings.theme));


document.querySelector('#secretary-panel').addEventListener('click',e=>{if(e.target===e.currentTarget)closeSecretary();});
document.querySelector('#secretary-panel').addEventListener('close',()=>document.querySelector('#secretary-launcher').setAttribute('aria-expanded','false'));

document.addEventListener('keydown',e=>{if(e.target.id==='chat-message'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.target.form.requestSubmit();}});

window.nativeVoiceError=text=>toast(text);

window.addEventListener('rhythm-voice-state',async()=>{const {voiceLabel,voiceProcessing}=await import('./voice.js');document.querySelectorAll('[data-action=chat-voice]').forEach(el=>{el.textContent=voiceLabel();el.disabled=voiceProcessing();});});
