export function savings(s,tab){
 const {available,saved,rate}=s.savings;
 const funds=tab==='funds';
 const money=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
 const fields=funds?[['available','Доступно на счетах, ₽',available]]:[['saved','Отложено, ₽',saved],['rate','Годовая ставка, %',rate]];
 return `<section class="card"><h2>${funds?'Мои средства':'Накопления'}</h2><p class="account-total">${money(funds?available:saved)}</p><form id="savings-form">${fields.map(([key,label,value])=>`<label class="field"><span>${label}</span><input type="number" name="${key}" min="0" max="${key==='rate'?100:100000000}" step="0.01" value="${value}" required></label>`).join('')}<button type="submit" class="btn primary">Сохранить</button></form>${funds?'':`<p>При указанной ставке ≈ ${money(saved*rate/100/365)} в день и ${money(saved*rate/100)} в год без капитализации.</p>`}</section>`;
}
