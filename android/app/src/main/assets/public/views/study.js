import {calendarView} from './calendar.js';
import {button} from '../ui.js';
import {lessonRow} from './calendar.js';
export const study=(s,date)=>calendarView(s,date,true)+(s.lessons.some(l=>!l.date)?`<details><summary>Старые шаблоны A/B</summary><div class="button-row">${['A','B'].map(w=>button(w,'set-week',w===s.settings.week?'selected':'secondary',`data-value="${w}"`)).join('')}</div>${s.lessons.filter(l=>!l.date&&l.week===s.settings.week).map(lessonRow).join('')}</details>`:'');
