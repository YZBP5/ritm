import {randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,access} from 'node:fs/promises';
import {passwordHash} from '../server/server.mjs';
await mkdir('.private',{recursive:true});
try{await access('.private/server.json');console.log('Existing account preserved.');process.exit(0);}catch{}
const password=randomBytes(15).toString('base64url'),token=randomBytes(32).toString('base64url');
const config={username:'owner',password:passwordHash(password),agentTokenHash:createHash('sha256').update(token).digest('hex'),host:'127.0.0.1',port:8787,dataDir:'.private/data',allowedOrigins:['http://127.0.0.1:5173','http://localhost:5173']};
await writeFile('.private/server.json',JSON.stringify(config,null,2),{mode:0o600});
await writeFile('.private/agent.json',JSON.stringify({url:'http://127.0.0.1:8787',token},null,2),{mode:0o600});
await writeFile('.private/login.txt',`Логин: owner\nПароль: ${password}\n`,{mode:0o600});
console.log('Single-owner account created. Credentials: .private/login.txt. Agent configured automatically.');
