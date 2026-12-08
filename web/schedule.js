// User-provided timetable. Explicit dates only; no recurrence inferred.
export const GROUP='402-ИС-23';
export const SCHEDULE_VERSION='402-november-2026-v1';
const subjects={
 mobile:['МДК.01.03','Разработка мобильных приложений','Кусков Ф. В.','К610'],
 standard:['ОП.09','Стандартизация, сертификация и техническое документоведение','Мохначева М. Г.','К602'],
 philosophy:['ОГСЭ.01','Основы философии','Иванникова О. В.','П434'],
 sport:['ОГСЭ.05.01','Физическая культура','Киселева А. Ю.',''],
 tools:['МДК.02.02','Инструментальные средства разработки программного обеспечения','Голонков И. Д.','К618'],
 english:['ОГСЭ.04','Иностранный язык в профессиональной деятельности','Зимовец Ю. Н.','512'],
 oop:['ОП.15','Основы объектно-ориентированного программирования','Иткин И. А.','К603'],
 economy:['ОП.07','Экономика отрасли','Мирзоев М. Р.',''],
 management:['ОП.12','Менеджмент в профессиональной деятельности','Шаврина А. В.','']
};
const times={1:['08:20','09:50'],2:['10:00','11:30'],3:['11:40','13:10'],4:['13:50','15:20'],5:['15:30','17:00'],6:['17:10','18:40']};
// [day of November, pair number, subject, optional room override]
const rows=[
 [2,4,'mobile'],[2,5,'standard'],[2,6,'philosophy'],
 [3,3,'sport'],[3,4,'tools'],[3,5,'english'],
 [5,4,'tools'],[5,5,'tools'],[5,6,'oop'],
 [6,3,'standard'],[6,4,'economy','К503'],[6,5,'economy','К503'],
 [7,1,'tools'],[7,2,'tools'],[7,3,'philosophy'],
 [9,4,'management','П622'],[9,5,'economy','К615'],[9,6,'economy','К615'],
 [10,3,'standard'],[10,4,'oop'],[10,5,'mobile'],
 [11,4,'english'],[11,5,'management','П422'],[11,6,'oop'],
 [12,3,'tools'],[12,4,'tools'],[12,5,'philosophy'],
 [13,4,'tools'],[13,5,'mobile'],[13,6,'philosophy'],
 [14,2,'sport'],[14,3,'mobile'],
 [16,4,'mobile'],[16,5,'standard'],[16,6,'philosophy'],
 [17,3,'sport'],[17,4,'management','П422'],[17,5,'english'],
 [18,3,'mobile'],[18,4,'mobile'],[18,5,'oop'],[18,6,'oop'],
 [19,4,'tools'],[19,5,'tools'],
 [20,3,'standard'],[20,4,'economy','К635'],[20,5,'economy','К635'],
 [21,1,'tools'],[21,2,'tools'],[21,3,'philosophy']
];
export const timetable=rows.map(([day,number,key,room])=>{
 const [code,title,teacher,defaultRoom]=subjects[key];
 const [time,end]=day===3?({3:['10:40','11:40'],4:['11:50','12:50'],5:['13:00','14:00']})[number]:times[number];
 return {id:`kmpo-402-2026-11-${String(day).padStart(2,'0')}-${number}`,group:GROUP,date:`2026-11-${String(day).padStart(2,'0')}`,number,code,title,teacher,room:room??defaultRoom,time,end,status:day===3&&number===4?'replacement':'normal',...(day===3&&number===4?{original:'ОП.12 Менеджмент в профессиональной деятельности · Шаврина А. В. · П422'}:{})};
});
export const schoolDays={
 '2026-11-03':{status:'normal',label:'Сокращённый день'},
 '2026-11-04':{status:'holiday',label:'День народного единства'}
};
export const normalizeGroup=g=>String(g||'').toUpperCase().replace(/[^А-ЯA-Z0-9]/g,'');
export function installSchedule(state){
 if(state.scheduleVersion===SCHEDULE_VERSION)return state;
 // Replace only this group's dated records in the supplied period. Other groups are untouched.
 state.lessons=state.lessons.filter(l=>!(l.date>='2026-11-02'&&l.date<='2026-11-22'&&normalizeGroup(l.group||state.settings.group)===normalizeGroup(GROUP)));
 state.lessons.push(...structuredClone(timetable));
 state.scheduleVersion=SCHEDULE_VERSION;
 return state;
}
