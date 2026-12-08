import {validPhotos} from './photos-validation.js';
import {installSchedule,normalizeGroup} from './schedule.js';
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function localDate(d=new Date()) {return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function initialState() {return installSchedule({
  version:1, revision:0, tasks:[], notes:[], shopping:[], lessons:[], health:[], workouts:[], imports:[],
  shifts:[], alarms:[], transactions:[], departures:{}, settings:{name:'',theme:'dark',monthlyBudget:0,group:'402-ИС-23',week:'A',commuteMinutes:120,departureBuffer:15,stepGoal:6000,quietStart:'22:00',quietEnd:'08:00',tone:'Мягкий',notifications:true},
  focusSessions:[], courseProgress:{}, savings:{available:0,saved:0,rate:0}, review:{}, roadmap:{}, focus:null
});}
const limits={tasks:3000,notes:3000,shopping:3000,lessons:1000,health:3000,workouts:1000,shifts:3000,alarms:200,transactions:10000,imports:1000};
export function validateState(s) {
  if(!s || s.version!==1 || !Number.isInteger(s.revision) || s.revision<0 || !s.settings || typeof s.settings!=='object')throw Error('Неподдерживаемый формат резервной копии');
  s.focusSessions??=[];s.courseProgress??={};s.savings??={available:0,saved:0,rate:0};
  if(!Array.isArray(s.focusSessions)||s.focusSessions.length>100000||s.focusSessions.some(x=>!x||typeof x.id!=='string'||!validDate(x.date)||!Number.isInteger(x.seconds)||x.seconds<0||x.seconds>86400))throw Error('Некорректная история фокуса');
  if(!s.courseProgress||typeof s.courseProgress!=='object'||Array.isArray(s.courseProgress)||Object.entries(s.courseProgress).some(([k,v])=>!/^([0-9]|10)$/.test(k)||typeof v!=='boolean'))throw Error('Некорректные темы курса');
  if(!s.savings||['available','saved','rate'].some(k=>!Number.isFinite(s.savings[k])||s.savings[k]<0||s.savings[k]>(k==='rate'?100:100000000)))throw Error('Некорректные накопления');
  s.shifts??=[];s.alarms??=[];s.transactions??=[];s.settings.monthlyBudget??=0;s.settings.commuteMinutes??=120;s.settings.theme??='dark';s.settings.departureBuffer??=15;s.departures??={};
  if(!Number.isFinite(s.settings.monthlyBudget)||s.settings.monthlyBudget<0||s.settings.monthlyBudget>10000000)throw Error('Некорректный бюджет');
  if(!['dark','light','system','sepia'].includes(s.settings.theme))throw Error('Неизвестная тема');
  if(!Number.isInteger(s.settings.departureBuffer)||s.settings.departureBuffer<0||s.settings.departureBuffer>120)throw Error('Некорректный запас на дорогу');
  if(!s.departures||typeof s.departures!=='object'||Array.isArray(s.departures))throw Error('Некорректные отметки выхода');
  for(const [date,value] of Object.entries(s.departures))if(!validDate(date)||!['left','arrived','not-left'].includes(value))throw Error('Некорректная отметка выхода');
  for(const [key,max] of Object.entries(limits)){
    if(!Array.isArray(s[key]) || s[key].length>max)throw Error(`Некорректный раздел: ${key}`);
    const ids=new Set();
    for(const v of s[key]){
      if(key==='imports'){if(typeof v!=='string')throw Error('Некорректная история импорта');continue;}
      if(!v || typeof v.id!=='string' || ids.has(v.id))throw Error(`Некорректные ID: ${key}`);
      ids.add(v.id);
      for(const val of Object.values(v))if(typeof val!=='string'&&typeof val!=='number'&&typeof val!=='boolean'&&val!==null)throw Error('Некорректное значение в копии');
    }
  }
  for(const key of ['review','roadmap'])if(!s[key] || typeof s[key]!=='object' || Array.isArray(s[key]))throw Error(`Некорректный раздел: ${key}`);
  for(const [entity,key] of Object.entries(collections))for(const t of s[key]){
    validateFields(entity,t,false);
    for(const required of requiredFields[entity])if(t[required]===undefined)throw Error(`Не хватает ${entity}.${required}`);
    if(entity==='task'&&t.end){
      if(!t.time||!t.date)throw Error('Для окончания задачи нужны дата и время начала');
      const endDate=t.endDate||(t.end<=t.time?nextDate(t.date):t.date);
      const minutes=Math.round((new Date(`${endDate}T${t.end}:00`)-new Date(`${t.date}T${t.time}:00`))/60000);
      if(!(minutes>0&&minutes<=1440))throw Error('Интервал задачи должен быть от 1 минуты до 24 часов');
      t.duration=minutes;
    }
    if(entity==='lesson'&&!t.date&&(!t.week||!t.day))throw Error('Нужна дата пары или прежний вариант A/B');
    if(entity==='shift'){
      const end=t.endDate||(t.end<=t.time?nextDate(t.date):t.date);
      const hours=(new Date(`${end}T${t.end}:00`)-new Date(`${t.date}T${t.time}:00`))/3600000;
      if(!(hours>0&&hours<=48))throw Error('Смена должна длиться от 1 минуты до 48 часов');
    }
    if(entity==='lesson'&&t.end<=t.time)throw Error('Некорректное время пары');
  }
  const photoSize=['shopping','health','workouts','transactions'].reduce((n,k)=>n+s[k].reduce((m,r)=>m+(r.photos?.length||0),0),0);
  if(photoSize>1200000)throw Error('Хранилище фото заполнено. Сохрани резервную копию и удали ненужные фото.');
  const datedSlots=new Set();
  for(const l of s.lessons.filter(l=>l.date)){
    const slot=`${normalizeGroup(l.group||s.settings.group)}:${l.date}:${l.time}`;
    if(datedSlots.has(slot))throw Error('Дубликат занятия на эту дату и время');datedSlots.add(slot);
  }
  if(!['A','B'].includes(s.settings.week)||!Number.isFinite(s.settings.stepGoal)||s.settings.stepGoal<1||s.settings.stepGoal>100000)throw Error('Некорректные настройки');
  if(!Number.isInteger(s.settings.commuteMinutes)||s.settings.commuteMinutes<0||s.settings.commuteMinutes>720)throw Error('Некорректное время дороги');
  for(const key of ['quietStart','quietEnd'])if(typeof s.settings[key]!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.settings[key]))throw Error('Некорректные часы тишины');
  for(const key of ['name','group','tone'])if(typeof s.settings[key]!=='string'||s.settings[key].length>500)throw Error('Некорректный профиль');
  if(typeof s.settings.notifications!=='boolean')throw Error('Некорректная настройка уведомлений');
  for(const [key,value] of Object.entries(s.review))if(!validDate(key)||typeof value!=='string'||value.length>10000)throw Error('Некорректный итог дня');
  for(const value of Object.values(s.roadmap))if(typeof value!=='boolean')throw Error('Некорректная карта развития');
  if(s.focus!==null&&(!s.focus||!Number.isFinite(s.focus.end)||s.focus.end<0))throw Error('Некорректный таймер');
  return s;
}
const schemas={
 task:{title:'text',date:'date',time:'time',end:'time',endDate:'date',duration:'duration',alarm:'bool',category:['Личное','Учёба','Дом','Здоровье','Работа'],priority:['Обычный','Важный'],firstStep:'text',done:'bool'},
 note:{title:'text',body:'long',pinned:'bool',updatedAt:'text',tag:['Идея','Заметка','Учёба','Самочувствие']},
 shopping:{name:'text',quantity:'text',category:['Продукты','Дом','Уход','Другое'],method:['Онлайн','В магазине'],price:'money',stock:'text',done:'bool',urgent:'bool',repeat:'text',lastPurchaseId:'text'},
 lesson:{title:'text',week:['A','B'],day:'day',date:'date',number:'pair',code:'text',group:'text',status:['normal','replacement','cancelled'],original:'text',time:'time',end:'time',room:'text',teacher:'text'},
 health:{date:'date',steps:'steps',sleep:'sleep',energy:'rating',mood:'rating',pulse:'pulse',hrv:'hrv',stress:'rating',symptoms:'long',source:'text'},
 workout:{title:'text',date:'date',time:'time',duration:'duration',friend:'text',plan:'long',result:'long',feeling:'long',done:'bool'},
 alarm:{title:'text',date:'date',time:'time',enabled:'bool',daily:'bool'},
 shift:{title:'text',date:'date',time:'time',endDate:'date',end:'time',amount:'money',paid:'bool',paidDate:'date',comment:'long'},
 transaction:{title:'text',date:'date',amount:'positiveMoney',direction:['expense','income'],category:['Продукты','Кафе и перекусы','Транспорт','Дом','Уход','Подписки','Развлечения','Учёба','Работа','Другое'],source:['manual','shopping','shift'],sourceId:'text',impulse:'bool',comment:'long'}
};
for(const entity of ['shopping','health','workout','transaction'])schemas[entity].photos='photos';
function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00');return !isNaN(d)&&localDate(d)===v;}
function nextDate(v){const d=new Date(v+'T12:00:00');d.setDate(d.getDate()+1);return localDate(d);}
function validateFields(type,data,strict=true){
 if(!data || typeof data!=='object'||Array.isArray(data))throw Error('data должен быть объектом');
 const schema=schemas[type];
 for(const [k,v] of Object.entries(data)){
  if(!strict&&['id','createdAt'].includes(k))continue;
  const rule=schema[k];if(!rule)throw Error(`Неизвестное поле ${type}.${k}`);
  if(v==='' && !['title','name','week','day','date'].includes(k)&&!requiredFields[type].includes(k))continue;
  let ok;
  if(Array.isArray(rule))ok=rule.includes(v);
  else if(rule==='text'||rule==='long')ok=typeof v==='string'&&v.length<=(rule==='long'?10000:500)&&(!['title','name'].includes(k)||v.trim().length>0);
  else if(rule==='date')ok=typeof v==='string'&&(v===''&&type==='task'||validDate(v));
  else if(rule==='time')ok=typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  else if(rule==='photos')ok=typeof v==='string'&&validPhotos(v);
  else if(rule==='bool')ok=typeof v==='boolean';
  else {const ranges={positiveMoney:[0.01,10000000],pair:[1,12],duration:[1,1440],day:[1,7],steps:[0,200000],sleep:[0,24],rating:[1,5],pulse:[20,250],hrv:[0,500],money:[0,10000000]};const [min,max]=ranges[rule];ok=typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;}
  if(!ok)throw Error(`Недопустимое значение: ${type}.${k}`);
 }
}
export const collections={task:'tasks',note:'notes',shopping:'shopping',lesson:'lessons',health:'health',workout:'workouts',shift:'shifts',transaction:'transactions',alarm:'alarms'};
const requiredFields={task:['title'],note:['title'],shopping:['name'],lesson:['title','time','end'],health:['date'],workout:['title','date'],shift:['title','date','time','end'],transaction:['title','date','amount','direction'],alarm:['title','date','time']};
export function parseProposal(text,state){
 if(text.length>1200000)throw Error('Слишком большой ответ');
 const stripped=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 const p=JSON.parse(stripped);
 if(p.schema_version!==1||typeof p.import_id!=='string'||!p.import_id.trim()||p.import_id.length>120)throw Error('Нужны schema_version: 1 и уникальный import_id');
 if(p.base_revision!==state.revision)throw Error('Контекст устарел. Скопируй новый запрос из приложения и получи обновлённый JSON.');
 if(state.imports.includes(p.import_id))throw Error('Этот ответ уже применён');
 if(!Array.isArray(p.operations)||!p.operations.length||p.operations.length>100)throw Error('Нужно от 1 до 100 действий');
 const result=structuredClone(state);const changes=[];
 for(const op of p.operations){
  if(!op || !['add','update','delete'].includes(op.action)||!collections[op.entity])throw Error('Неизвестное действие или раздел');
  const list=result[collections[op.entity]];
  if(op.action==='add'){
   if(op.entity==='task'&&op.data&&op.data.date===undefined)op.data.date=localDate();
   validateFields(op.entity,op.data);
   for(const k of requiredFields[op.entity])if(op.data[k]===undefined)throw Error(`Не хватает ${op.entity}.${k}`);
   if(op.entity==='lesson' && op.data.end<=op.data.time)throw Error('Конец пары должен быть позже начала');
   list.push({id:uid(),createdAt:new Date().toISOString(),...op.data});
   changes.push({action:'Добавить',entity:op.entity,label:op.data.title||op.data.name||op.data.date,data:op.data});
  }else{
   const i=list.findIndex(x=>x.id===op.id);if(i<0)throw Error(`Запись не найдена: ${op.id}`);
   const before=structuredClone(list[i]);
   if(op.action==='delete')list.splice(i,1);
   else {validateFields(op.entity,op.data);Object.assign(list[i],op.data);if(op.entity==='lesson'&&list[i].end<=list[i].time)throw Error('Некорректное время пары');}
   changes.push({action:op.action==='delete'?'Удалить':'Изменить',entity:op.entity,label:before.title||before.name||before.date,data:op.data||{},before});
  }
 }
 result.imports.push(p.import_id);result.revision++;
 validateState(result);
 return {state:result,changes,summary:typeof p.summary==='string'?p.summary.slice(0,2000):''};
}
export function buildPrompt(state,question,selected,{compact=false,assistant=false}={}){
 const context={revision:state.revision,today:localDate(),time:new Date().toLocaleTimeString('ru-RU'),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,profile:{group:state.settings.group,week:state.settings.week,tone:state.settings.tone}};
 context.profile.commuteMinutes=state.settings.commuteMinutes;
 for(const key of selected)if(['tasks','notes','shopping','lessons','health','workouts','shifts','transactions','review','alarms'].includes(key))context[key]=Array.isArray(state[key])?state[key].map(({photos,...record})=>({...record,...(photos?{photoCount:JSON.parse(photos).length}:{})})):state[key];
 if(assistant){
  const fields=Object.fromEntries(Object.entries(schemas).filter(([entity])=>selected.includes(collections[entity])));
  return JSON.stringify({request:question,context,settings:state.settings,savings:state.savings,focus:state.focus,
   fields,proposalFormat:{schema_version:1,import_id:'unique-id',base_revision:state.revision,
    operations:[{action:'add|update|delete',entity:'task',id:'для update/delete',data:{title:'Пример'}}]}});
 }
 return `Ты мой личный помощник по времени, учёбе, покупкам, движению и самочувствию. Помоги с запросом ниже. Сначала задай только необходимые уточняющие вопросы. Не придумывай даты, расписание, диагнозы и факты. При прокрастинации предложи один маленький первый шаг, без стыда и давления. Не отменяй дела на основе приблизительных показателей здоровья. Учитывай отдых и дорогу. Изменения обсуждаем в чате; когда договоримся, выдай ОДИН блок JSON для импорта в приложение «Ритм». Никаких команд, скриптов, покупок и отправки сообщений: только записи приложения.
ФОРМАТ: {"schema_version":1,"import_id":"уникальная-строка","base_revision":${state.revision},"summary":"Что изменится","operations":[{"action":"add","entity":"task","data":{"title":"Первый шаг","duration":5}}]}
action: add, update, delete. Для update/delete обязателен id существующей записи. Для add/update данные в data. Для delete data не нужно. Не дублируй существующие записи. Не больше 100 операций. base_revision должен совпадать с контекстом. Даты YYYY-MM-DD, время HH:mm, числа без единиц, done/urgent — boolean.
ДОПУСТИМЫЕ ПОЛЯ (пустые необязательные поля можно опускать):
task: title (обязательно при add), date, time (начало), end (окончание), endDate (если конец <= начало и дата конца не указана — следующие сутки), duration (1–1440 мин, вычисли из интервала), category (Личное/Учёба/Дом/Здоровье/Работа), priority (Обычный/Важный), firstStep, done. Сон 21:00–09:00 означает 12 часов на следующие сутки, а не отрицательную длительность.
note: title (обязательно), body, tag (Идея/Заметка/Учёба/Самочувствие).
transaction: title, date, amount (>0, рубли), direction (expense/income) — обязательны. category (Продукты/Кафе и перекусы/Транспорт/Дом/Уход/Подписки/Развлечения/Учёба/Работа/Другое), source (manual/shopping/shift), sourceId, impulse (boolean), comment. Оплаченные смены автоматически учитываются в доходах: не дублируй их транзакциями. Не придумывай расходы, сумму, дату или факт оплаты.
shopping: name (обязательно), quantity (строка), category (Продукты/Дом/Уход/Другое), method (Онлайн/В магазине), price (рубли за всю позицию), stock, done, urgent, repeat (строка).
lesson: title, date (конкретная дата), time, end (обязательно); number (номер пары 1–12), code, group, room, teacher, status (normal/replacement/cancelled), original (что заменили). end позже time. Не повторяй занятия по неделям автоматически.
health: date (обязательно), steps (0–200000), sleep (0–24 часов), energy/mood/stress (1–5), pulse (20–250), hrv (0–500 мс), symptoms, source. Неизвестные измерения опускай.
workout: title и date (обязательно), time, duration (мин), friend, plan (план), result (фактические упражнения, подходы, повторы, вес), feeling (усилие и самочувствие), done. Предлагай прогрессию по истории, не меняй нагрузку автоматически. Фото не включены в текстовый контекст, только их количество; не утверждай, что видел их.
alarm: title, date YYYY-MM-DD, time HH:mm (обязательны), enabled и daily (boolean). Самостоятельный будильник создавай как alarm, не как task. Для сна используй task title Сон, time и end; пробуждение создаётся автоматически, не дублируй его alarm. task.alarm=false отключает конкретное пробуждение.
shift: title, date (дата начала), time, end (обязательно), endDate (дата конца, если не указана и end <= time, это следующие сутки), amount (ожидаемая оплата всей смены в рублях), paid (boolean), paidDate, comment. Учитывай ночные смены и отдых после них. Не придумывай суммы или факт оплаты.
Расписание привязано к датам. Если пользователь приложит фото расписания или замен, сначала уточни неразборчивое. Дорога до учёбы в одну сторону указана в profile.commuteMinutes.
КОНТЕКСТ:\n${JSON.stringify(context,null,compact?undefined:2)}\nЗАПРОС ПОЛЬЗОВАТЕЛЯ:\n${question||'Помоги составить реалистичный план дня.'}`;
}
