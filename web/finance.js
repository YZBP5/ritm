import {localDate} from './core.js';
export function guessCategory(title){const text=title.toLowerCase();for(const [pattern,category] of [[/метро|такси|автобус|проезд|транспорт/,'Транспорт'],[/кофе|перекус|шаурм|бургер|кафе|пицц/,'Кафе и перекусы'],[/подписк|тариф|интернет/,'Подписки'],[/молок|хлеб|яйц|продукт|круп/,'Продукты'],[/шампун|стрижк|космет/,'Уход']])if(pattern.test(text))return category;return 'Другое';}
export function ledger(s){
 const manual=s.transactions||[];
 const shifts=s.shifts.filter(w=>w.paid&&Number(w.amount)>0&&!manual.some(t=>t.direction==='income'&&t.source==='shift'&&t.sourceId===w.id)).map(w=>({id:'paid-shift-'+w.id,title:w.title,date:w.paidDate||w.date,amount:Number(w.amount),direction:'income',category:'Работа',source:'shift',sourceId:w.id,derived:true}));
 return [...manual,...shifts].sort((a,b)=>b.date.localeCompare(a.date));
}
export function monthSummary(s,month=localDate().slice(0,7)){
 const entries=ledger(s).filter(t=>t.date.startsWith(month));
 const sum=direction=>Math.round(entries.filter(t=>t.direction===direction).reduce((n,t)=>n+t.amount,0)*100)/100;
 const expenses=sum('expense'),income=sum('income'),budget=s.settings.monthlyBudget||0,categories={};
 for(const t of entries.filter(t=>t.direction==='expense'))categories[t.category||'Другое']=(categories[t.category||'Другое']||0)+t.amount;
 return {entries,expenses,income,balance:Math.round((income-expenses)*100)/100,budget,left:Math.round((budget-expenses)*100)/100,impulse:entries.filter(t=>t.direction==='expense'&&t.impulse).reduce((n,t)=>n+t.amount,0),categories:Object.entries(categories).sort((a,b)=>b[1]-a[1])};
}
