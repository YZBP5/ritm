import {initialState,validateState} from './core.js';
import {installSchedule,SCHEDULE_VERSION} from './schedule.js';
const KEY='rhythm.state.v1',UNDO='rhythm.undo.v1';
export let storageWarning='';
let state=initialState();
try {const raw=localStorage.getItem(KEY);if(raw){state=validateState(JSON.parse(raw));if(state.scheduleVersion!==SCHEDULE_VERSION){installSchedule(state);state.revision++;localStorage.setItem(KEY,JSON.stringify(state));}}}catch{storageWarning='Не удалось прочитать сохранённые данные. Исходная копия сохранена. Восстанови резервную копию через настройки.';}
export const getState=()=>state;
export function commit(next,{undo=false}={}){
 validateState(next);
 // Persist before replacing in-memory state: a full disk must not silently lose edits.
 if(storageWarning)throw Error('Сначала экспортируй повреждённые данные и восстанови копию в настройках.');
 if(undo)localStorage.setItem(UNDO,JSON.stringify(state));
 localStorage.setItem(KEY,JSON.stringify(next));state=next;
 window.dispatchEvent(new Event('rhythm-change'));
}
export function mutate(fn){const next=structuredClone(state);fn(next);next.revision=state.revision+1;commit(next);}
export function restore(next){validateState(next);next.revision=Math.max(next.revision,state.revision)+1;storageWarning='';commit(next,{undo:true});}
export function undoImport(){const raw=localStorage.getItem(UNDO);if(!raw)throw Error('Нет изменений для отмены');const prev=validateState(JSON.parse(raw));prev.revision=state.revision+1;prev.imports=[...new Set([...state.imports,...prev.imports])];commit(prev);localStorage.removeItem(UNDO);}
export const hasUndo=()=>!!localStorage.getItem(UNDO);
export const rawBackup=()=>localStorage.getItem(KEY)||JSON.stringify(state);
