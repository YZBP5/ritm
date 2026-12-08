import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,parseProposal,buildPrompt,validateState} from '../web/core.js';
import {mergeStates} from '../web/sync-model.js';
const photo='data:image/jpeg;base64,/9j/AAAA';
test('photos and workout facts survive import, backup and independent sync edits',()=>{const s=initialState();const next=parseProposal(JSON.stringify({schema_version:1,import_id:'photo-test',base_revision:s.revision,operations:[{action:'add',entity:'workout',data:{title:'Зал',date:'2026-11-10',plan:'3 × 10 × 20 кг',result:'3 × 8 × 20 кг',feeling:'Тяжело',photos:JSON.stringify([photo])}}]}),s).state;assert.equal(validateState(JSON.parse(JSON.stringify(next))).workouts[0].result,'3 × 8 × 20 кг');const remote=structuredClone(next);remote.workouts[0].feeling='Легко';const local=structuredClone(next);local.workouts[0].plan='План уточнён';const merged=mergeStates(next,local,remote);assert.equal(merged.workouts[0].photos,JSON.stringify([photo]));const prompt=buildPrompt(next,'Нагрузка',['workouts']);assert.ok(prompt.includes('photoCount'));assert.ok(!prompt.includes(photo));});
test('reject unsafe photo URLs and excessive images',()=>{for(const photos of ['["https://example.com/a.jpg"]','["data:image/svg+xml;base64,AAAA"]',JSON.stringify(Array(5).fill(photo))]){const s=initialState();s.health.push({id:'h',date:'2026-11-10',photos});assert.throws(()=>validateState(s));}});

