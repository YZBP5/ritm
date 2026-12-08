import {parseProposal,validateState} from '../web/core.js';
const allowedSettings=new Set(['theme','monthlyBudget','commuteMinutes','departureBuffer','name','stepGoal','tone','notifications','sleepAlarm','secretaryProactive','quietStart','quietEnd']);
export function applySecretaryResult(result,state){
 let next=structuredClone(state),count=0;
 if(result.proposal){const parsed=parseProposal(JSON.stringify(result.proposal),next);next=parsed.state;count=result.proposal.operations.length;}
 if(result.settings){
  if(typeof result.settings!=='object'||Array.isArray(result.settings)||Object.keys(result.settings).some(k=>!allowedSettings.has(k)))throw Error('Секретарь вернул недопустимые настройки. Изменения не сохранены.');
  for(const key of ['notifications','sleepAlarm','secretaryProactive'])if(key in result.settings&&typeof result.settings[key]!=='boolean')throw Error('Некорректное значение настройки');
  Object.assign(next.settings,result.settings);count+=Object.keys(result.settings).length;if(!result.proposal)next.revision++;
 }
 validateState(next);
 return {state:next,count};
}
