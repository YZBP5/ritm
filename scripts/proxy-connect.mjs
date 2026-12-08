// PuTTY proxy helper: CONNECT tunnel through the local VPN's HTTP proxy.
import net from 'node:net';
const [host,port]=process.argv.slice(2);
if(!/^[a-zA-Z0-9.\-]+$/.test(host||'')||!/^\d+$/.test(port||''))throw Error('host and port required');
const socket=net.connect(Number(process.env.RHYTHM_PROXY_PORT||10809),'127.0.0.1');
socket.setTimeout(20000,()=>{process.stderr.write('Proxy timeout\n');socket.destroy();process.exit(1);});
socket.on('error',e=>{process.stderr.write(e.message+'\n');process.exit(1);});
let header=Buffer.alloc(0);
function connect(chunk){
 header=Buffer.concat([header,chunk]);const end=header.indexOf('\r\n\r\n');if(end<0){if(header.length>16384)socket.destroy();return;}
 if(!/^HTTP\/1\.[01] 200 /.test(header.toString('ascii'))){process.stderr.write('Proxy CONNECT rejected\n');socket.destroy();process.exit(1);}
 socket.off('data',connect);socket.setTimeout(0);const rest=header.subarray(end+4);if(rest.length)process.stdout.write(rest);
 process.stdin.pipe(socket);socket.pipe(process.stdout);
}
socket.on('data',connect);socket.on('connect',()=>socket.write(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n\r\n`));
socket.on('close',()=>process.exit(0));
