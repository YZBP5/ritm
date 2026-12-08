import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,validateState,localDate} from '../web/core.js';
import {startFocus,settleFocus,pauseFocus,focusSeconds} from '../web/focus.js';
test('focus survives reload, caps time at completion and settles once',()=>{
 const s=initialState(),start=new Date(2026,10,6,12).getTime();startFocus(s,60,start);
 const loaded=validateState(JSON.parse(JSON.stringify(s)));
 assert.equal(focusSeconds(loaded,localDate(new Date(start)),start+7200000),3600);
 settleFocus(loaded,start+7200000);settleFocus(loaded,start+7200000);
 assert.equal(loaded.focusSessions.reduce((n,x)=>n+x.seconds,0),3600);
});
test('session crossing midnight credits each day separately; early stop credits actual time',()=>{
 const s=initialState(),start=new Date(2026,10,6,23,45).getTime();startFocus(s,60,start);settleFocus(s,start+1800000);
 assert.equal(focusSeconds(s,'2026-11-06'),900);assert.equal(focusSeconds(s,'2026-11-07'),900);
 assert.equal(focusSeconds(s,'2026-11-08'),0);
});
test('active timer cannot be silently replaced',()=>{const s=initialState();startFocus(s);assert.throws(()=>startFocus(s));});
test('paused time is excluded and remaining duration survives reload',()=>{
 let s=initialState();const start=new Date(2026,10,6,12).getTime();startFocus(s,60,start);pauseFocus(s,start+600000);
 s=validateState(JSON.parse(JSON.stringify(s)));assert.equal(s.focus.remaining,3000000);
 pauseFocus(s,start+1800000);settleFocus(s,start+2400000);
 assert.equal(focusSeconds(s,'2026-11-06'),1200);
});
