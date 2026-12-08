import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,validateState,parseProposal} from '../web/core.js';
import {timetable,installSchedule} from '../web/schedule.js';
import {weekDates,addDays,lessonsOn,dayInfo,commute,shiftEnd,shiftDuration,shiftsOn} from '../web/calendar.js';
import {calendarView} from '../web/views/calendar.js';
import {quickTask} from '../web/quick-entry.js';

// Independent transcription of the supplied schedule: pair / discipline / room.
const expected={
 2:[[4,'МДК.01.03','К610'],[5,'ОП.09','К602'],[6,'ОГСЭ.01','П434']],
 3:[[3,'ОГСЭ.05.01',''],[4,'МДК.02.02','К618'],[5,'ОГСЭ.04','512']],
 4:[],5:[[4,'МДК.02.02','К618'],[5,'МДК.02.02','К618'],[6,'ОП.15','К603']],
 6:[[3,'ОП.09','К602'],[4,'ОП.07','К503'],[5,'ОП.07','К503']],
 7:[[1,'МДК.02.02','К618'],[2,'МДК.02.02','К618'],[3,'ОГСЭ.01','П434']],8:[],
 9:[[4,'ОП.12','П622'],[5,'ОП.07','К615'],[6,'ОП.07','К615']],
 10:[[3,'ОП.09','К602'],[4,'ОП.15','К603'],[5,'МДК.01.03','К610']],
 11:[[4,'ОГСЭ.04','512'],[5,'ОП.12','П422'],[6,'ОП.15','К603']],
 12:[[3,'МДК.02.02','К618'],[4,'МДК.02.02','К618'],[5,'ОГСЭ.01','П434']],
 13:[[4,'МДК.02.02','К618'],[5,'МДК.01.03','К610'],[6,'ОГСЭ.01','П434']],
 14:[[2,'ОГСЭ.05.01',''],[3,'МДК.01.03','К610']],15:[],
 16:[[4,'МДК.01.03','К610'],[5,'ОП.09','К602'],[6,'ОГСЭ.01','П434']],
 17:[[3,'ОГСЭ.05.01',''],[4,'ОП.12','П422'],[5,'ОГСЭ.04','512']],
 18:[[3,'МДК.01.03','К610'],[4,'МДК.01.03','К610'],[5,'ОП.15','К603'],[6,'ОП.15','К603']],
 19:[[4,'МДК.02.02','К618'],[5,'МДК.02.02','К618']],
 20:[[3,'ОП.09','К602'],[4,'ОП.07','К635'],[5,'ОП.07','К635']],
 21:[[1,'МДК.02.02','К618'],[2,'МДК.02.02','К618'],[3,'ОГСЭ.01','П434']],22:[]
};
const names={
 'МДК.01.03':['Разработка мобильных приложений','Кусков Ф. В.'],
 'ОП.09':['Стандартизация, сертификация и техническое документоведение','Мохначева М. Г.'],
 'ОГСЭ.01':['Основы философии','Иванникова О. В.'],
 'ОГСЭ.05.01':['Физическая культура','Киселева А. Ю.'],
 'МДК.02.02':['Инструментальные средства разработки программного обеспечения','Голонков И. Д.'],
 'ОГСЭ.04':['Иностранный язык в профессиональной деятельности','Зимовец Ю. Н.'],
 'ОП.15':['Основы объектно-ориентированного программирования','Иткин И. А.'],
 'ОП.07':['Экономика отрасли','Мирзоев М. Р.'],
 'ОП.12':['Менеджмент в профессиональной деятельности','Шаврина А. В.']
};
const times={1:['08:20','09:50'],2:['10:00','11:30'],3:['11:40','13:10'],4:['13:50','15:20'],5:['15:30','17:00'],6:['17:10','18:40']};
for(const [day,rows] of Object.entries(expected))test(`November ${day}: all subjects, teachers, rooms and times`,()=>{
 const s=initialState(),date=`2026-11-${day.padStart(2,'0')}`,lessons=lessonsOn(s,date);
 assert.deepEqual(lessons.map(l=>[l.number,l.code,l.room]),rows);
 for(const l of lessons){assert.deepEqual([l.title,l.teacher],names[l.code]);const clock=Number(day)===3?{3:['10:40','11:40'],4:['11:50','12:50'],5:['13:00','14:00']}[l.number]:times[l.number];assert.deepEqual([l.time,l.end],clock);}
 const html=calendarView(s,date,true);
 for(const l of lessons){assert.ok(html.includes(l.title));assert.ok(html.includes(l.teacher));assert.ok(html.includes(l.time));assert.ok(html.includes(l.number+' пара'));}
 const ids=[...html.matchAll(/data-entity="lesson" data-id="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(ids,lessons.map(l=>l.id));
});
test('exact weeks, holidays, replacements and no recurrence',()=>{
 const s=initialState();assert.equal(timetable.length,50);assert.equal(new Set(timetable.map(l=>l.id)).size,50);
 for(const [start,count] of [['2026-11-02',15],['2026-11-09',17],['2026-11-16',18]]){const week=weekDates(start);assert.equal(week[0],start);assert.equal(week.reduce((n,d)=>n+lessonsOn(s,d).length,0),count);assert.equal(new Date(week[6]+'T12:00:00').getDay(),0);}
 assert.equal(dayInfo(s,'2026-11-04').status,'holiday');assert.ok(calendarView(s,'2026-11-04').includes('День народного единства'));
 const replacement=lessonsOn(s,'2026-11-03')[1];assert.equal(replacement.status,'replacement');assert.ok(replacement.original.includes('Шаврина А. В.'));assert.ok(replacement.original.includes('П422'));
 assert.equal(lessonsOn(s,'2026-11-23').length,0);assert.equal(lessonsOn(s,'2026-12-02').length,0);
 assert.deepEqual(weekDates('2026-12-01'),['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06']);
});
test('schedule migration is idempotent and preserves other groups and personal records',()=>{
 const s=initialState();delete s.scheduleVersion;s.lessons.push({id:'other',group:'401-ИС-23',date:'2026-11-04',title:'Other',time:'09:00',end:'10:00'});s.tasks.push({id:'t',title:'Personal'});
 installSchedule(s);installSchedule(s);assert.equal(s.lessons.length,51);assert.ok(s.lessons.some(l=>l.id==='other'));assert.equal(s.tasks[0].title,'Personal');validateState(s);
});
test('commute reflects shortened day and changes, not fixed pair times',()=>{
 const s=initialState();assert.deepEqual(commute(s,'2026-11-03').map(c=>[c.time,c.end]),[['08:40','10:40'],['14:00','16:00']]);
 assert.deepEqual(commute(s,'2026-11-02').map(c=>[c.time,c.end]),[['11:50','13:50'],['18:40','20:40']]);assert.equal(commute(s,'2026-11-04').length,0);
 s.lessons.filter(l=>l.date==='2026-11-02').forEach(l=>l.status='cancelled');assert.equal(commute(s,'2026-11-02').length,0);
});
test('night shift spans midnight, payment is independent and invalid intervals fail',()=>{
 const s=initialState(),w={id:'shift',title:'Ночь',date:'2026-11-03',time:'22:00',end:'08:00',amount:4000,paid:false};s.shifts.push(w);validateState(s);
 assert.equal(shiftEnd(w),'2026-11-04');assert.equal(shiftDuration(w),10);assert.equal(shiftsOn(s,'2026-11-04').length,1);assert.equal(shiftsOn(s,'2026-11-05').length,0);
 const p={schema_version:1,base_revision:s.revision,import_id:'paid',operations:[{action:'update',entity:'shift',id:'shift',data:{paid:true,paidDate:'2026-11-05'}}]};const r=parseProposal(JSON.stringify(p),s);assert.equal(r.state.shifts[0].paid,true);assert.equal(r.state.shifts[0].amount,4000);
 s.shifts[0].endDate='2026-11-02';assert.throws(()=>validateState(s),/Смена/);
});
test('duplicate dated lesson is rejected without changing state',()=>{
 const s=initialState(),l=s.lessons[0],{id,...data}=l;
 const p={schema_version:1,base_revision:s.revision,import_id:'duplicate',operations:[{action:'add',entity:'lesson',data}]};assert.throws(()=>parseProposal(JSON.stringify(p),s),/Дубликат/);assert.equal(s.lessons.length,50);
});
test('one-line tasks accept plain text and optional time',()=>{assert.deepEqual(quickTask('Купить хлеб','2026-11-03'),{title:'Купить хлеб',date:'2026-11-03'});assert.deepEqual(quickTask('18:30 В зал','2026-11-03'),{title:'В зал',date:'2026-11-03',time:'18:30'});assert.equal(addDays('2026-11-30',1),'2026-12-01');});
