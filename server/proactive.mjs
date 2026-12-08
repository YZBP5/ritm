import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chatReply} from './gemini.mjs';
import {localDate} from '../web/core.js';
export function proactiveWindow(state,now,log={}){
 if(state.settings.secretaryProactive===false||!state.settings.notifications)return false;
 const day=localDate(now),minutes=now.getHours()*60+now.getMinutes();
 const toMinutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));const start=toMinutes(state.settings.quietStart),end=toMinutes(state.settings.quietEnd);
 if(minutes<600||minutes>=1230||(start!==end&&(start<end?minutes>=start&&minutes<end:minutes>=start||minutes<end)))return false;
 const later=minutes+30;if(start!==end&&(start<end?later>=start&&later<end:later>=start||later<end))return false;
 if(log.day===day&&log.count>=2||now.getTime()-(log.at||0)<3*3600000)return false;
 if(state.tasks.some(t=>t.id.startsWith('secretary-checkin-')&&!t.done&&t.date===day))return false;
 return ![...state.lessons,...state.shifts,...state.workouts].some(t=>t.date===day&&t.time&&t.end&&minutes>=toMinutes(t.time)&&minutes<=toMinutes(t.end));
}
export async function planCheckIn({state,dataDir,config,now=new Date(),generate}){
 const file=path.join(dataDir,'secretary-proactive.json');let log={};try{log=JSON.parse(await readFile(file,'utf8'));}catch{}
 if(!proactiveWindow(state,now,log))return null;
 const day=localDate(now);await writeFile(file,JSON.stringify({day,count:(log.day===day?log.count||0:0)+1,at:now.getTime()}),{mode:0o600});
 const result=await chatReply({state,config,generate,input:{message:'Проверка инициативного секретаря. Ничего не меняй, proposal=null и settings=null. Посмотри актуальные данные. Есть ли действительно полезный короткий вопрос пользователю о ближайшем деле, отдыхе, самочувствии или неразобранной заметке? Не считай отсутствие записи фактом бездействия. Не повторяй уже созданные напоминания. Если повода нет, ответь ровно НЕ_НУЖНО. Иначе reply — один доброжелательный вопрос до 240 символов. Не требуй немедленного ответа.'}});
 if(result.reply.trim()==='НЕ_НУЖНО'||result.proposal||result.settings)return null;
 const at=new Date(now.getTime()+30*60000);
 return {schema_version:1,import_id:'secretary-checkin-'+now.getTime(),base_revision:state.revision,operations:[{action:'add',entity:'task',data:{title:'Секретарь: '+result.reply.slice(0,220),date:localDate(at),time:at.toTimeString().slice(0,5),firstStep:result.reply.slice(0,500),category:'Личное',priority:'Обычный'}}]};
}
