import {readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {collections, parseProposal} from '../web/core.js';

// Read the current revision separately with agent.mjs. Only restore a field if
// a clean copy of the same field on the same record explains all damaged spans.
const [snapshotFile, outputFile, ...backupDirs] = process.argv.slice(2);
if (!snapshotFile || !outputFile || !backupDirs.length) {
  throw Error('Usage: node scripts/repair-text.mjs snapshot.json proposal.json backup-directory...');
}
const source = JSON.parse(await readFile(snapshotFile, 'utf8'));
const state = source.state ?? source;
const fields = [];
for (const [entity, collection] of Object.entries(collections)) {
  for (const row of state[collection] ?? []) {
    for (const [field, value] of Object.entries(row)) {
      if (typeof value !== 'string' || !value.includes('\uFFFD') || field === 'id' || field === 'photos') continue;
      fields.push({entity, collection, id:row.id, field, value, matches:new Set()});
    }
  }
}
function compatible(damaged, clean) {
  const parts = damaged.split(/(\uFFFD+)/u);
  // Matching is bounded by the number of damaged bytes. Preserve every intact
  // character, including punctuation, in its original order.
  let positions = new Set([0]);
  for (const part of parts) {
    const next = new Set();
    for (const pos of positions) {
      if (part.startsWith('\uFFFD')) {
        for (let i=0; i<=part.length && pos+i<=clean.length; i++) next.add(pos+i);
      } else if (clean.startsWith(part,pos)) next.add(pos+part.length);
    }
    positions = next;
    if (!positions.size) return false;
  }
  return positions.has(clean.length);
}
for (const directory of backupDirs) {
  for (const file of await readdir(directory)) {
    if (!file.endsWith('.json') || !/(state|applied|transfer|^\d+\.json)/i.test(file)) continue;
    let previous;
    try {previous = JSON.parse(await readFile(path.join(directory,file),'utf8'));} catch {continue;}
    previous = previous.state ?? previous;
    for (const item of fields) {
      const clean = previous[item.collection]?.find?.(row => row.id === item.id)?.[item.field];
      if (typeof clean === 'string' && !clean.includes('\uFFFD') && compatible(item.value,clean)) item.matches.add(clean);
    }
  }
}
const updates = new Map();
for (const item of fields) {
  if (item.matches.size !== 1) continue;
  const key = item.entity+'/'+item.id;
  const operation = updates.get(key) || {action:'update',entity:item.entity,id:item.id,data:{}};
  operation.data[item.field] = [...item.matches][0];
  updates.set(key, operation);
}
const operations = [...updates.values()];
const proposal = {schema_version:1,import_id:randomUUID(),base_revision:state.revision,operations};
if (operations.length) parseProposal(JSON.stringify(proposal), structuredClone(state));
await writeFile(outputFile, JSON.stringify(proposal,null,2),{mode:0o600});
console.log('Повреждённых полей:',fields.length,'однозначно восстановлено в предложении:',fields.filter(f=>f.matches.size===1).length,'записей:',operations.length);
