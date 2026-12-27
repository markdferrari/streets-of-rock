export interface EngineInstance {load?(path:string):Promise<unknown>;init(path:string):Promise<void>;preloadFile(url:string,path:string):Promise<void>;start(config:Record<string,unknown>):Promise<void>;}
export function runtimeFileSizes(base:string,sizes:Record<string,number>):Record<string,number> {
 const directory=base.slice(0,base.lastIndexOf('/')+1);
 return Object.fromEntries(Object.entries(sizes).map(([name,bytes])=>[`${directory}${name}`,bytes]));
}
export function supportsWorkletAudio(host:{isSecureContext:boolean;AudioContext?:{prototype:object};AudioWorkletNode?:unknown}):boolean {
 return host.isSecureContext && !!host.AudioContext && 'audioWorklet' in host.AudioContext.prototype && typeof host.AudioWorkletNode==='function';
}
export async function startRuntime(engine:EngineInstance,base:string,packs:string[],audioAvailable=true):Promise<void> {
 if(!packs.length||new Set(packs).size!==packs.length||packs.some(p=>!/^[a-z0-9_-]+\.pck$/.test(p)))throw new Error('Invalid pack mount order');
 // The pinned Godot init wrapper does not propagate a rejected download promise.
 // Await its public loader first so missing WASM reaches the actionable Retry state.
 if(engine.load)await engine.load(base);
 await engine.init(base);
 for(const pack of packs)await engine.preloadFile(`${base.slice(0,base.lastIndexOf('/')+1)}${pack}`,pack);
 await engine.start({args:['--main-pack',packs[0],...audioAvailable?[]:['--audio-driver','Dummy']]});
}
