import {intervalEnd} from './calendar.js';
export const isSleepTask=t=>/(?:^|\s)(сон|спать|ложусь|отбой)(?:\s|$|[,.!:])/i.test(t.title||'');
export function buildWakeAlarms(s,now=Date.now()){
 const manual=(s.alarms||[]).filter(a=>a.enabled!==false).map(a=>{
  let date=a.daily?new Date(now):new Date(a.date+'T12:00:00');
  const [h,m]=a.time.split(':').map(Number);date.setHours(h,m,0,0);if(a.daily&&date.getTime()<=now)date.setDate(date.getDate()+1);
  return {id:'manual-'+a.id,title:a.title,time:date.getTime(),daily:!!a.daily};
 });
 const sleep=s.settings.sleepAlarm===false?[]:s.tasks.filter(t=>!t.done&&t.alarm!==false&&isSleepTask(t)&&t.date&&t.time&&(t.end||t.duration)).map(t=>{
  const time=t.end?new Date(`${intervalEnd(t.date,t.time,t.end,t.endDate)}T${t.end}:00`).getTime():new Date(`${t.date}T${t.time}:00`).getTime()+t.duration*60000;
  return {id:'wake-'+t.id,title:'Пора вставать · '+t.title,time};
 });
 return [...manual,...sleep].filter(a=>Number.isFinite(a.time)&&a.time>now).sort((a,b)=>a.time-b.time).slice(0,100);
}
