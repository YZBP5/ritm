import {esc,button,taskRow} from '../ui.js';
import {localDate} from '../core.js';
export function tasks(s,filter='active',query=''){
 const items=s.tasks.filter(t=>(filter==='all'||filter==='done'?filter==='all'||t.done:filter==='today'?t.date===localDate()&&!t.done:filter==='overdue'?t.date&&t.date<localDate()&&!t.done:!t.done)&&(!query||[t.title,t.firstStep,t.category].join(' ').toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'99').localeCompare(b.time||'99'));
 return `<div class="toolbar"><div class="tabs">${[['active','В работе'],['today','Сегодня'],['overdue','Просрочены'],['done','Готово'],['all','Все']].map(([v,t])=>button(t,'task-filter',v===filter?'selected':'text',`data-value="${v}"`)).join('')}</div><input id="task-search" type="search" value="${esc(query)}" placeholder="Поиск" aria-label="Поиск задач"></div>${items.map(taskRow).join('')||'<div class="blank-day">Задач нет</div>'}<details class="focus-details"><summary>Таймер и помощь</summary><div class="focus-card"><div class="timer" id="timer-display">05:00</div><div class="button-row">${[5,15,25].map(n=>button(n+' мин','focus-start','secondary',`data-minutes="${n}"`)).join('')}${button('Стоп','focus-stop','text')}${button('Не могу начать','help-start','text')}${button('Обсудить план','discuss-plan','text')}</div></div></details>`;
}

