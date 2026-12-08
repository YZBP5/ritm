import {localDate,uid} from './core.js';
export const courseTopics=['Типы','Условия, циклы и массивы','Классы','Объекты','ООП','Пакеты','Перечисления','Сетевые протоколы','Терминал','Git','Maven'];
export function startFocus(s,minutes=60,now=Date.now()){
 if(s.focus)throw Error('Сначала останови текущий таймер');
 s.focus={id:uid(),start:now,end:now+minutes*60000,remaining:minutes*60000,programming:true};
}
export function pauseFocus(s,now=Date.now()){
 const f=s.focus;if(!f?.programming)throw Error('Открой текущий таймер в задачах');
 if(f.start){const remaining=Math.max(0,f.end-now);settleFocus(s,now);if(remaining)s.focus={...f,start:0,end:0,remaining};}
 else s.focus={...f,start:now,end:now+f.remaining};
}
export function settleFocus(s,now=Date.now()){
 const f=s.focus;if(!f)return;
 if(f.programming&&f.start){
  let cursor=f.start,until=Math.min(now,f.end);
  while(cursor<until){const d=new Date(cursor),date=localDate(d);d.setHours(24,0,0,0);const end=Math.min(until,d.getTime());s.focusSessions.push({id:uid(),date,seconds:Math.floor((end-cursor)/1000)});cursor=end;}
 }
 s.focus=null;
}
export function focusSeconds(s,date=localDate(),now=Date.now()){
 let total=(s.focusSessions||[]).filter(x=>x.date===date).reduce((n,x)=>n+x.seconds,0);
 const f=s.focus;if(f?.programming&&f.start){const midnight=new Date(date+'T00:00:00').getTime(),next=new Date(midnight);next.setDate(next.getDate()+1);total+=Math.max(0,Math.floor((Math.min(now,f.end,next.getTime())-Math.max(f.start,midnight))/1000));}return total;
}
