import {localDate} from './core.js';
import {GROUP,normalizeGroup,schoolDays} from './schedule.js';
export function addDays(date,n){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d);}
export function intervalEnd(date,time,end,endDate){return endDate||(end<=time?addDays(date,1):date);}
export function intervalMinutes(date,time,end,endDate){return Math.round((new Date(`${intervalEnd(date,time,end,endDate)}T${end}:00`)-new Date(`${date}T${time}:00`))/60000);}
export function taskOnDate(t,date){if(t.date===date)return true;return !!(t.date&&t.time&&t.end&&t.date<date&&intervalEnd(t.date,t.time,t.end,t.endDate)>=date&&!(intervalEnd(t.date,t.time,t.end,t.endDate)===date&&t.end==='00:00'));}
export function monday(date){const d=new Date(date+'T12:00:00');return addDays(date,-((d.getDay()+6)%7));}
export function weekDates(date){const start=monday(date);return Array.from({length:7},(_,i)=>addDays(start,i));}
export function lessonsOn(s,date){return s.lessons.filter(l=>l.date===date&&normalizeGroup(l.group||s.settings.group)===normalizeGroup(s.settings.group)).sort((a,b)=>a.time.localeCompare(b.time));}
export function dayInfo(s,date){
 if(normalizeGroup(s.settings.group)===normalizeGroup(GROUP)&&schoolDays[date])return schoolDays[date];
 return new Date(date+'T12:00:00').getDay()===0?{status:'weekend',label:'Воскресенье · выходной'}:null;
}
export function shiftEnd(w){return w.endDate||((w.end||'')<=(w.time||'')?addDays(w.date,1):w.date);}
export function shiftDuration(w){return (new Date(`${shiftEnd(w)}T${w.end}:00`)-new Date(`${w.date}T${w.time}:00`))/3600000;}
export function shiftsOn(s,date){return (s.shifts||[]).filter(w=>w.date<=date&&shiftEnd(w)>=date&&!(shiftEnd(w)===date&&w.end==='00:00'));}
export function commute(s,date){
 const lessons=lessonsOn(s,date).filter(l=>l.status!=='cancelled');if(!lessons.length)return [];
 const minutes=Number(s.settings.commuteMinutes??120);
 const at=(time,offset)=>{const d=new Date(`${date}T${time}:00`);d.setMinutes(d.getMinutes()+offset);return {date:localDate(d),time:`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};};
 return [{title:'Дорога в колледж',...at(lessons[0].time,-minutes),end:lessons[0].time,duration:minutes},{title:'Дорога домой',date,time:lessons.at(-1).end,end:at(lessons.at(-1).end,minutes).time,endDate:at(lessons.at(-1).end,minutes).date,duration:minutes}];
}
