// CLI for terminal assistants. Credentials stay in the ignored .private directory.
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {jsonRequest} from './http-client.mjs';
const config=JSON.parse(await readFile(new URL('../.private/agent.json',import.meta.url),'utf8'));
const [command,file]=process.argv.slice(2);
async function request(endpoint,method='GET',body){
 const r=await jsonRequest(config.url+endpoint,{method,headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body,proxy:config.proxy});
 if(r.status!==200)throw Error(`${r.status}: ${r.data.error}`);return r.data;
}
if(command==='status'){const r=await request('/api/state');console.log(JSON.stringify({connected:true,serverVersion:r.serverVersion,tasks:r.state.tasks.length,notes:r.state.notes.length,transactions:r.state.transactions.length}));}
else if(command==='read')console.log(JSON.stringify(await request('/api/state'),null,2));
else if(command==='instructions')console.log((await request('/api/instructions')).prompt);
else if(command==='settings'){const input=JSON.parse(await readFile(file,'utf8'));console.log(JSON.stringify(await request('/api/settings','POST',input),null,2));}
else if(['apply','preview'].includes(command)){
 const operations=JSON.parse(await readFile(file,'utf8'));const current=await request('/api/state');
 if(Array.isArray(operations)&&operations.some(op=>op.action!=='add'))throw Error('For update/delete provide a full proposal with the revision you actually read.');
 // Explicit expected revision from the file is required for updates/deletes; never silently rebase a stale plan.
 const proposal=Array.isArray(operations)?{schema_version:1,import_id:randomUUID(),base_revision:current.state.revision,operations}:operations;
 console.log(JSON.stringify(await request('/api/proposals','POST',{serverVersion:current.serverVersion,proposal,preview:command==='preview'}),null,2));
}else console.log('node scripts/agent.mjs read | instructions | preview FILE | apply FILE');
