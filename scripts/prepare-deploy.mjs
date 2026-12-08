import {readFile,writeFile,mkdir} from 'node:fs/promises';
const local=JSON.parse(await readFile('.private/server.json','utf8'));
const production={...local,host:'0.0.0.0',port:9444,dataDir:'/opt/rhythm/.private/data',tlsKey:'/opt/rhythm/tls/key.pem',tlsCert:'/opt/rhythm/tls/cert.pem',timezone:'Europe/Moscow'};
await mkdir('.tmp',{recursive:true});
await writeFile('.private/production-server.json',JSON.stringify(production,null,2),{mode:0o600});
console.log('Production config prepared; credentials preserved.');
