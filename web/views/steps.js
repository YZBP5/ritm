import {button,esc,dateLabel} from '../ui.js';

export function steps(s,sensor={supported:false,enabled:false,steps:0,history:[]}){
 const goal=s.settings.stepGoal||6000,percent=Math.min(100,(sensor.steps||0)/goal*100);
 const byDate=new Map();
 for(const h of s.health.filter(h=>Number.isFinite(h.steps))){const old=byDate.get(h.date);if(!old||h.steps>old.steps)byDate.set(h.date,{date:h.date,steps:h.steps});}
 for(const h of sensor.history||[]){const old=byDate.get(h.date);if(!old||h.steps>old.steps)byDate.set(h.date,h);}
 const history=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
 return `<section class="steps-page">
  <div class="steps-orbit" style="--step-progress:${percent}%"><div><small>Встроенный счётчик · сегодня</small><strong id="live-steps">${Number(sensor.steps||0).toLocaleString('ru-RU')}</strong><span>шагов</span></div></div>
  <div class="steps-goal">Цель ${goal.toLocaleString('ru-RU')} шагов</div>
  <div class="button-row steps-actions">${sensor.enabled?button('Приостановить','steps-stop','secondary'):button('Включить шагомер','steps-start','primary')}${button('Разрешить постоянную работу','steps-background','secondary')}${button('Виджет шагов','widget-steps','text')}</div>
  <p class="steps-status">${sensor.supported?(sensor.enabled?'Шаги считаются в фоне с момента включения. Телефон должен быть с тобой.':'Шагомер выключен. История сохранена.'):'На телефоне с подходящим датчиком подсчёт работает в фоне.'}</p>
  ${sensor.batteryRestricted?'<div class="notice">Android может останавливать приложение. Нажми «Разрешить постоянную работу» и отключи ограничение работы в фоне.</div>':''}
  ${sensor.lastError?`<div class="notice">${esc(sensor.lastError)}</div>`:''}
  ${history.length?`<h3>История шагов</h3><small>Данные со снимков Mstep и встроенного датчика. Значения одного дня не складываются.</small><div class="steps-history">${history.slice().reverse().map(day=>`<div><span>${dateLabel(day.date)}</span><strong>${Number(day.steps).toLocaleString('ru-RU')}</strong><div class="steps-history-line"><span style="width:${Math.min(100,day.steps/goal*100)}%"></span></div></div>`).join('')}</div>`:''}
  <div class="day-tools">${button('Добавить шаги / фото','add-health','secondary')}${button('Дневник самочувствия','go-health','text')}${button('Изменить цель','go-settings','text')}</div>
 </section>`;
}
