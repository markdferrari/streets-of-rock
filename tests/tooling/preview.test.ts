import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {it,expect} from 'vitest';import {serveFile} from '../../scripts/preview';
import {gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {get} from 'node:http';
import {once} from 'node:events';
it('delivers the complete large response to a slow reader under Bun',async()=>{
 const root=mkdtempSync(join(tmpdir(),'sor-preview-slow-'));
 const bytes=Buffer.alloc(12*1024*1024,123);writeFileSync(join(root,'sor.wasm'),bytes);
 const child=spawn('bun',['-e',`import {createPreviewServer} from './scripts/preview';const server=createPreviewServer(process.argv[1]);server.listen(0,'127.0.0.1',()=>console.log(server.address().port));`,root],{stdio:['ignore','pipe','pipe']});
 let resume:ReturnType<typeof setTimeout>|undefined;
 try{
  const port=await new Promise<number>((resolve,reject)=>{
   child.stdout.once('data',data=>resolve(Number(String(data).trim())));
   child.once('error',reject);child.once('exit',()=>reject(new Error('Preview exited before listening')));
   child.stderr.once('data',data=>reject(new Error(String(data))));
  });
  const received=await new Promise<Buffer>((resolve,reject)=>{
   const request=get(`http://127.0.0.1:${port}/sor.wasm`,response=>{
    const chunks:Buffer[]=[];
    response.pause();resume=setTimeout(()=>response.resume(),6000);
    response.on('data',chunk=>chunks.push(chunk));response.on('end',()=>resolve(Buffer.concat(chunks)));
    response.on('error',reject);
   });
   request.on('error',reject);
  });
  expect(received.equals(bytes)).toBe(true);
 }finally{
  clearTimeout(resume);
  if(child.exitCode===null&&child.signalCode===null){child.kill();await once(child,'exit');}
  rmSync(root,{recursive:true,force:true});
 }
},20000);
it('compresses engine downloads when accepted and reports the transferred length',()=>{
 const root=mkdtempSync(join(tmpdir(),'sor-preview-'));try{
  const bytes=Buffer.from('wasm payload '.repeat(4096));writeFileSync(join(root,'sor.wasm'),bytes);
  const compressed=serveFile(root,'/sor.wasm','gzip, deflate, br');
  expect(compressed.headers['Content-Encoding']).toBe('gzip');
  expect(compressed.headers.Vary).toBe('Accept-Encoding');
  expect(compressed.headers['Content-Type']).toBe('application/wasm');
  expect(Number(compressed.headers['Content-Length'])).toBe(compressed.body!.length);
  expect(compressed.body!.length).toBeLessThan(bytes.length);
  expect(gunzipSync(compressed.body!)).toEqual(bytes);
  for(const encoding of [undefined,'br','gzip;q=0','gzip;q=0.0, br']){
   const plain=serveFile(root,'/sor.wasm',encoding);
   expect(plain.headers['Content-Encoding']).toBeUndefined();
   expect(plain.headers.Vary).toBe('Accept-Encoding');
   expect(Number(plain.headers['Content-Length'])).toBe(bytes.length);
   expect(plain.body).toEqual(bytes);
  }
 }finally{rmSync(root,{recursive:true,force:true});}
});
it('serves correct engine MIME types, errors for missing assets and confines traversal',()=>{
 const root=mkdtempSync(join(tmpdir(),'sor-preview-'));try{
  writeFileSync(join(root,'index.html'),'shell');writeFileSync(join(root,'sor.wasm'),'wasm');writeFileSync(join(root,'sor.pck'),'pack');writeFileSync(join(root,'.gdignore'),'');
  expect(serveFile(root,'/sor.wasm').headers['Content-Type']).toBe('application/wasm');
  expect(serveFile(root,'/sor.pck').headers['Content-Type']).toBe('application/octet-stream');
  expect(serveFile(root,'/releases/id/missing.wasm').status).toBe(404);expect(serveFile(root,'/.gdignore').status).toBe(404);
  expect(serveFile(root,'/../outside').status).toBe(403);expect(serveFile(root,'/%2e%2e/outside').status).toBe(403);
  expect(serveFile(root,'/').body?.toString()).toBe('shell');
 }finally{rmSync(root,{recursive:true,force:true});}
});
