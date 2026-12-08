import {button,esc} from '../ui.js';
import {courseTopics,focusSeconds} from '../focus.js';
export function focusCard(s){
 const seconds=focusSeconds(s),f=s.focus;
 return `<section class="focus-card"><small>ТИШЕ ЕДЕШЬ — ДАЛЬШЕ БУДЕШЬ</small><h2>Час программирования сегодня</h2><p id="focus-progress">${Math.floor(seconds/60)} из 60 минут</p><progress id="focus-meter" max="3600" value="${Math.min(3600,seconds)}" style="width:100%"></progress><div class="timer" id="timer-display">60:00</div><div class="button-row">${f?`${button(f.start?'Пауза':'Продолжить','programming-pause','secondary')}${button('Завершить','programming-stop','text')}`:button('Начать 60 минут','programming-start','primary')}</div><p>Практикуйся в своём темпе. Сегодня — новый день.</p></section>`;
}
export function focus(s){return `${focusCard(s)}<details open><summary>Основы Java · практика</summary><p>Отмечай темы после самостоятельной практики.</p>${courseTopics.map((t,i)=>button(`${s.courseProgress?.[i]?'✓':'○'} ${esc(t)}`,'course-topic','secondary',`data-index="${i}"`)).join(' ')}</details>`;}
