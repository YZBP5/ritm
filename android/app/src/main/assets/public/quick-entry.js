import {localDate} from './core.js';
import {addDays,intervalMinutes} from './calendar.js';
// Optional conveniences; a plain sentence is always enough.
export function quickTask(text,date){
 let title=text.trim(),time='',end='';
 if(/^послезавтра\s+/i.test(title)){date=addDays(localDate(),2);title=title.replace(/^послезавтра\s+/i,'');}
 else if(/^завтра\s+/i.test(title)){date=addDays(localDate(),1);title=title.replace(/^завтра\s+/i,'');}
 else if(/^сегодня\s+/i.test(title)){date=localDate();title=title.replace(/^сегодня\s+/i,'');}
 const sleep=title.match(/^(?:сон|спать|ложусь)\s+(?:(?:с|со|в)\s*)?([01]?\d|2[0-3])(?::([0-5]\d))?\s*(?:[-–—]|до|,?\s*(?:встать|встаю|подъём)\s*в?)\s*([01]?\d|2[0-3])(?::([0-5]\d))?\s*$/i);
 if(sleep){time=sleep[1].padStart(2,'0')+':'+(sleep[2]||'00');end=sleep[3].padStart(2,'0')+':'+(sleep[4]||'00');return {title:'Сон',date,time,end,duration:intervalMinutes(date,time,end),alarm:true};}
 const range=title.match(/^(?:с\s+)?([01]?\d|2[0-3])(?::([0-5]\d))?\s*(?:[-–—]|до)\s*([01]?\d|2[0-3])(?::([0-5]\d))?\s+/i);
 if(range){time=range[1].padStart(2,'0')+':'+(range[2]||'00');end=range[3].padStart(2,'0')+':'+(range[4]||'00');title=title.slice(range[0].length).trim();}
 const match=!range&&title.match(/^(?:в\s+)?([01]?\d|2[0-3]):([0-5]\d)\s+/);
 if(match){time=match[1].padStart(2,'0')+':'+match[2];title=title.slice(match[0].length).trim();}
 if(!title)throw Error('Напиши, что сделать');
 return {title,date,...(time?{time}:{}),...(end?{end,duration:intervalMinutes(date,time,end)}:{})};
}
