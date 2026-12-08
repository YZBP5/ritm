import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
export function jsonRequest(url,{method='GET',headers={},body,proxy,timeoutMs=20000}={}){
 const target=new URL(url);let agent;
 if(proxy&&target.protocol==='https:'){
  const p=new URL(proxy);agent=new https.Agent();
  agent.createConnection=(options,done)=>{
   const tunnel=http.request({host:p.hostname,port:p.port||80,method:'CONNECT',path:target.hostname+':'+(target.port||443),headers:{Host:target.host},timeout:15000});
   tunnel.on('connect',(res,socket,head)=>{if(res.statusCode!==200){socket.destroy();return done(Error('Proxy rejected CONNECT'));}if(head.length)socket.unshift(head);const secure=tls.connect({socket,servername:target.hostname,rejectUnauthorized:true});secure.once('secureConnect',()=>done(null,secure));secure.once('error',done);});
   tunnel.once('error',done);tunnel.once('timeout',()=>tunnel.destroy(Error('Proxy timeout')));tunnel.end();
  };
 }
 return new Promise((resolve,reject)=>{
  const client=target.protocol==='https:'?https:http;
  const req=client.request(target,{method,headers,agent,timeout:timeoutMs},res=>{const chunks=[];let size=0;res.on('data',chunk=>{size+=chunk.length;if(size>12000000){req.destroy(Error('Response too large'));return;}chunks.push(chunk);});res.on('end',()=>{try{resolve({status:res.statusCode,data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))});}catch(e){reject(e);}});});
  req.once('error',reject);req.once('timeout',()=>req.destroy(Error('Request timeout')));if(body)req.write(JSON.stringify(body));req.end();
 });
}
