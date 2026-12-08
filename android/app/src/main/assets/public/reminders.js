import {localDate} from './core.js';
import {lessonsOn,addDays} from './calendar.js';
export function plannedDeparture(s,date){
 const first=lessonsOn(s,date).find(l=>l.status!=='cancelled');if(!first)return null;
 const start=new Date(`${date}T${first.time}:00`).getTime();
 const travel=(s.settings.commuteMinutes??120)*60000,buffer=(s.settings.departureBuffer??15)*60000;
 return {first,start,leaveAt:start-travel-buffer,latest:start-travel,travel,buffer};
}
export function departureStatus(s,date,now=Date.now()){
 const plan=plannedDeparture(s,date);if(!plan)return null;
 const mark=s.departures?.[date];
 if(mark==='arrived')return {...plan,label:'Ты на месте',state:'arrived'};
 if(mark==='left')return {...plan,label:'В пути',state:'left'};
 const late=Math.ceil((now+plan.travel-plan.start)/60000);
 return {...plan,label:late>0?`Если ехать сейчас: примерно на ${late} мин позже начала`:now>=plan.leaveAt?'Пора выходить':'Выход с запасом',state:late>0?'late':'waiting'};
}
export function buildReminders(s,now=Date.now()){
 if(!s.settings.notifications)return [];
 const result=[];
 const add=(id,title,body,time,extra={})=>{if(Number.isFinite(time)&&time>now)result.push({id,title,body,time,urgent:true,...extra});};
 for(const [entity,items] of [['task',s.tasks],['workout',s.workouts],['shift',s.shifts]])for(const item of items){
  if(item.done||!item.date)continue;
  // Untimed tasks still get a reminder; nothing else needs filling in.
  const time=new Date(`${item.date}T${item.time||'09:00'}:00`).getTime();
  add(`${entity}-${item.id}`,item.title,item.firstStep||'Пора начать',time,{taskId:entity==='task'?item.id:'',urgent:!item.id.startsWith('secretary-checkin-')});
  if(item.time&&!item.id.startsWith('secretary-checkin-'))add(`${entity}-${item.id}-before`,`Через 10 минут: ${item.title}`,'Подготовься к началу',time-600000);
  if(entity==='task'&&!item.time&&item.date===localDate(new Date(now))&&time<=now&&item.createdAt){const created=Date.parse(item.createdAt);if(now-created<60000)add(`task-${item.id}-new`,item.title,'Ты добавил дело без времени. Когда начнёшь?',created+300000);}
 }
 for(let i=0;i<35;i++){
  const date=addDays(localDate(new Date(now)),i),plan=plannedDeparture(s,date);if(!plan)continue;
  const state=s.departures?.[date];
  if(state!=='left'&&state!=='arrived'){
   add(`leave-${date}`,'Пора выходить на учёбу',`Дорога ≈ ${s.settings.commuteMinutes} мин. Первая пара в ${plan.first.time}.`,plan.leaveAt,{departureDate:date,kind:'departure'});
   add(`leave-check-${date}`,'Ты уже вышел?',`Без учёта пробок сейчас можно успеть к ${plan.first.time}.`,plan.latest,{departureDate:date,kind:'departure'});
  }
  for(const l of lessonsOn(s,date).filter(l=>l.status!=='cancelled'))add(`lesson-${l.id}`,`${l.number?l.number+' пара · ':''}${l.title}`,`${l.time}–${l.end} · ${l.room?'ауд. '+l.room:'аудитория не указана'}`,new Date(`${date}T${l.time}:00`).getTime());
 }
 if(s.focus?.end>now)add('focus','Время фокуса закончилось','Сделай паузу',s.focus.end);
 return result.sort((a,b)=>a.time-b.time).slice(0,200);
}
