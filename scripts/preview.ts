import {createServer} from 'node:http';
import {existsSync,readFileSync,realpathSync,statSync} from 'node:fs';
import {extname,resolve,sep} from 'node:path';
import {gzipSync,constants} from 'node:zlib';
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.wasm':'application/wasm','.pck':'application/octet-stream','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.mp3':'audio/mpeg','.wav':'audio/wav'};
export function serveFile(root:string,url:string,acceptEncoding=''):{status:number;headers:Record<string,string>;body:Buffer|null} {
 let path:string;try{path=decodeURIComponent(url.split('?')[0]!);}catch{return {status:400,headers:{},body:null};}
 if(path.includes('\0')||path.includes('\\')||path.split('/').includes('..'))return {status:403,headers:{},body:null};
 if(path.split('/').some(segment=>segment.startsWith('.')))return {status:404,headers:{},body:null};
 const base=resolve(root),file=resolve(base,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(base+sep))return {status:403,headers:{},body:null};
 if(!existsSync(file)||!statSync(file).isFile())return {status:404,headers:{'Content-Type':'text/plain'},body:Buffer.from('Required resource not found')};
 if(!realpathSync(file).startsWith(realpathSync(base)+sep))return {status:403,headers:{},body:null};
 const headers:Record<string,string>={'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':path.startsWith('/releases/')?'public, max-age=31536000, immutable':'no-cache',Vary:'Accept-Encoding'};
 let body=readFileSync(file);
 const gzipAccepted=acceptEncoding.split(',').some(value=>{const [coding,...parameters]=value.trim().toLowerCase().split(';');const q=parameters.find(p=>p.trim().startsWith('q='));return coding==='gzip'&&(!q||Number(q.trim().slice(2))>0);});
 if(body.length>=1024&&/\.(wasm|pck|js|html|json|webmanifest|svg)$/.test(file)&&gzipAccepted){
  // Fast compression keeps local preview startup responsive, including cold phone loads.
  const compressed=gzipSync(body,{level:constants.Z_BEST_SPEED});
  if(compressed.length<body.length){body=compressed;headers['Content-Encoding']='gzip';}
 }
 headers['Content-Length']=String(body.length);
 return {status:200,headers,body};
}
export function createPreviewServer(dir:string){
 const server=createServer((req,res)=>{const file=serveFile(dir,req.url??'/',req.headers['accept-encoding']);res.writeHead(file.status,file.headers);res.end(file.body);});
 // Bun's node:http bridge can start this timer while a large response is still draining.
 // A slow phone must be able to finish the response before the connection closes.
 server.keepAliveTimeout=0;
 return server;
}
if(import.meta.main){
 const args=process.argv.slice(2).filter(a=>a!=='--');let dir='dist',host='127.0.0.1',port=4173;
 for(let i=0;i<args.length;i++){const value=args[++i];if(!value)throw new Error('Missing preview argument');if(args[i-1]==='--dir')dir=value;else if(args[i-1]==='--host')host=value;else if(args[i-1]==='--port')port=Number(value);else throw new Error('Unknown preview argument');}
 if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error('Invalid port');
 createPreviewServer(dir).listen(port,host,()=>console.log(`Serving ${dir} on http://${host}:${port}`));
}
