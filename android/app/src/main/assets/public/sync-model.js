import {validateState} from './core.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function mergeStates(base,local,remote,choices={}){
 const conflicts=[];
 function merge(b,l,r,path){
  // Both foreground polling and Android's background job may advance the same
  // sensor counter. A day's measured steps only increase; keep the newer count.
  if(/^health\.rhythm-steps-[\d-]+\.steps$/.test(path)&&Number.isFinite(l)&&Number.isFinite(r))return Math.max(l,r);
  if(same(l,r))return structuredClone(l);
  if(same(l,b))return r===undefined?undefined:structuredClone(r);
  if(same(r,b))return l===undefined?undefined:structuredClone(l);
  if(Array.isArray(l)&&Array.isArray(r)&&Array.isArray(b)){
   if(path==='imports')return [...new Set([...l,...r])];
   if([...b,...l,...r].every(x=>x&&typeof x.id==='string')){
    const bm=new Map(b.map(x=>[x.id,x])),lm=new Map(l.map(x=>[x.id,x])),rm=new Map(r.map(x=>[x.id,x]));
    return [...new Set([...rm.keys(),...lm.keys(),...bm.keys()])].map(id=>merge(bm.get(id),lm.get(id),rm.get(id),path+'.'+id)).filter(x=>x!==undefined);
   }
  }
  if(l&&r&&typeof l==='object'&&typeof r==='object'&&!Array.isArray(l)&&!Array.isArray(r)){
   const out={};for(const key of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){
    if(key==='revision'&&path==='')continue;
    const value=merge(b?.[key],l[key],r[key],path?path+'.'+key:key);if(value!==undefined)out[key]=value;
   }return out;
  }
  if(choices[path]==='local')return l===undefined?undefined:structuredClone(l);
  if(choices[path]==='remote')return r===undefined?undefined:structuredClone(r);
  conflicts.push(path);return r===undefined?undefined:structuredClone(r);
 }
 const result=merge(base,local,remote,'');
 if(conflicts.length)throw Object.assign(Error('Одни и те же данные изменены на двух устройствах. Правки сохранены локально.'),{conflicts});
 result.revision=Math.max(local.revision,remote.revision)+1;
 return validateState(result);
}
