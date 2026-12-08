export const esc=(v='')=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={calendar:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4 M7 14h2 M12 14h2',home:'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',tasks:'M9 5h12M9 12h12M9 19h12M3 5l1 1 2-3M3 12l1 1 2-3M3 19l1 1 2-3',notes:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',study:'M2 8l10-5 10 5-10 5zM6 10v7c4 3 8 3 12 0v-7M22 8v8',shopping:'M3 3h2l3 12h11l3-9H6M9 20h.01M18 20h.01',health:'M3 12h4l3-8 4 16 3-8h4',gym:'M3 8v8M6 5v14M6 12h12M18 5v14M21 8v8',ai:'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',roadmap:'M5 22V3M5 3h14l-3 4 3 4H5',plus:'M12 5v14M5 12h14',arrow:'M5 12h14M14 7l5 5-5 5',check:'M5 12l4 4L19 6',clock:'M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',close:'M6 6l12 12M18 6L6 18',chevron:'M9 5l7 7-7 7'};
export const icon=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(paths[name]||paths.notes).split('M').filter(Boolean).map(p=>`<path d="M${p}"/>`).join('')}</svg>`;
export const button=(text,action,kind='primary',extra='')=>`<button type="button" class="btn ${kind}" data-action="${action}" ${extra}>${text}</button>`;
export const tag=(text,cls='')=>`<span class="tag ${cls}">${esc(text)}</span>`;
export const empty=(title,text,action,label)=>`<div class="empty">${icon('plus')}<h3>${title}</h3><p>${text}</p>${action?button(label,action,'secondary'):''}</div>`;
export const sectionHead=(title,sub,action)=>`<div class="section-head"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:''}</div>${action||''}</div>`;
export function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),4000);}
export function modal(html){document.querySelector('#modal-content').innerHTML=`<button class="close" aria-label="Закрыть" data-action="close">${icon('close')}</button>${html}`;const d=document.querySelector('#modal');if(!d.open)d.showModal();}
export function closeModal(){document.querySelector('#modal').close();}
export const dateLabel=(d)=>d?new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'Без даты';
export const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
export function taskRow(t){
 const duration=t.duration?`${Math.floor(t.duration/60)?Math.floor(t.duration/60)+' ч ':''}${t.duration%60?t.duration%60+' мин':''}`.trim():'';
 const interval=t.time?`${t.time}${t.end?' — '+t.end+(t.end<=t.time?' · +1 день':''):''}`:'';
 const meta=[interval,duration,t.date?dateLabel(t.date):''].filter(Boolean).join(' · ');
 return `<div class="task-row ${t.done?'done':''}"><button class="check ${t.done?'checked':''}" data-action="toggle" data-entity="tasks" data-id="${esc(t.id)}" aria-label="${t.done?'Вернуть задачу':'Завершить задачу'}">${t.done?icon('check'):''}</button><button class="row-body" data-action="edit" data-entity="task" data-id="${esc(t.id)}"><strong>${esc(t.title)}</strong>${meta?`<small>${esc(meta)}</small>`:''}${t.firstStep?`<span class="first-step">${esc(t.firstStep)}</span>`:''}</button>${t.priority==='Важный'?tag('Важно','peach'):''}</div>`;
}
export const entityNames={task:'Задача',note:'Заметка',shopping:'Покупка',lesson:'Пара',health:'Самочувствие',workout:'Тренировка',shift:'Смена',transaction:'Запись о деньгах',alarm:'Будильник'};
