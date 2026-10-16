import {describe,it,expect} from 'vitest';
import {PwaController} from '../../web/pwa';
function fixture(installed=false){
 const doc=Object.assign(new EventTarget(),{fullscreenEnabled:true,fullscreenElement:null as unknown,documentElement:{requestFullscreen:()=>{calls.push('request');return Promise.resolve();}}});
 const queries=new Map<string,EventTarget & {matches:boolean}>();
 const win=Object.assign(new EventTarget(),{navigator:{userAgent:'Android Chrome'},matchMedia:(query:string)=>{if(!queries.has(query))queries.set(query,Object.assign(new EventTarget(),{matches:installed&&query.includes('standalone')}));return queries.get(query)!;}});
 const calls:string[]=[],events:any[]=[];
 const pwa=new PwaController(win as any,doc as any,(type,detail)=>events.push({type,...detail}));
 return {doc,win,pwa,calls,events,queries};
}
describe('PWA privileges and lifecycle',()=>{
 it('requests synchronously on first Play, never waits to continue, never retries automatically',async()=>{
  const f=fixture();f.pwa.activate('play');f.calls.push('intent');expect(f.calls).toEqual(['request','intent']);
  f.pwa.activate('play');expect(f.calls).toHaveLength(2);
  f.doc.fullscreenElement={};f.doc.dispatchEvent(new Event('fullscreenchange'));
  expect(f.pwa.snapshot().fullscreenActive).toBe(true);
  f.doc.fullscreenElement=null;f.doc.dispatchEvent(new Event('fullscreenchange'));f.doc.dispatchEvent(new Event('fullscreenchange'));
  expect(f.events.filter(e=>e.type==='fullscreenExited')).toHaveLength(1);
  f.pwa.activate('play');expect(f.calls).toHaveLength(2);
  f.pwa.activate('enter-fullscreen');expect(f.calls).toHaveLength(3);
 });
 it('handles denied and unsupported entry without repeated prompts',async()=>{
  const f=fixture();f.doc.documentElement.requestFullscreen=()=>Promise.reject(new Error('denied'));
  f.pwa.activate('play');await Promise.resolve();expect(f.pwa.snapshot().requestState).toBe('denied');
  f.pwa.activate('dismiss-pwa');expect(f.pwa.snapshot().guidance).toBe('');f.pwa.activate('play');expect(f.pwa.snapshot().guidance).toBe('');
  const g=fixture();g.doc.fullscreenEnabled=false;g.pwa.activate('play');expect(g.calls).toEqual([]);expect(g.pwa.snapshot().requestState).toBe('unsupported');
 });
 it('skips browser requests in installed launches and never derives cache status from installation',()=>{
  const f=fixture(true);f.pwa.activate('play');f.pwa.activate('install-app');expect(f.calls).toEqual([]);
  expect(f.pwa.snapshot().installAvailability).toBe('installed');expect(f.events.some(e=>e.type==='cacheStatus')).toBe(false);
 });
 it('consumes one install offer synchronously and has dismissible manual help',async()=>{
  const f=fixture();f.pwa.activate('install-help');expect(f.pwa.snapshot().help).toContain('Chrome');
  f.pwa.activate('close-install-help');expect(f.pwa.snapshot().guidance).toBe('');
  const offer=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt:()=>{f.calls.push('prompt');return Promise.resolve();},userChoice:Promise.resolve({outcome:'dismissed'})});
  f.win.dispatchEvent(offer);expect(offer.defaultPrevented).toBe(true);expect(f.pwa.snapshot().installAvailability).toBe('offer-available');
  f.pwa.activate('install-app');expect(f.calls).toEqual(['prompt']);f.pwa.activate('install-app');expect(f.calls).toEqual(['prompt']);await Promise.resolve();
  f.win.dispatchEvent(new Event('appinstalled'));expect(f.pwa.snapshot().installAvailability).toBe('installed');
 });
 it('removes listeners and ignores pending promises after disposal',async()=>{
  const f=fixture();let reject!:(e:Error)=>void;f.doc.documentElement.requestFullscreen=()=>new Promise((_,r)=>{reject=r;});
  f.pwa.activate('play');f.pwa.dispose();const count=f.events.length;reject(new Error('late'));await Promise.resolve();
  f.doc.fullscreenElement={};f.doc.dispatchEvent(new Event('fullscreenchange'));expect(f.events).toHaveLength(count);
 });
});
it('publishes installed display changes and removes all observed media listeners on disposal',()=>{
 const doc=Object.assign(new EventTarget(),{fullscreenEnabled:false,fullscreenElement:null,documentElement:{}});
 const media=Object.assign(new EventTarget(),{matches:false});const win=Object.assign(new EventTarget(),{navigator:{userAgent:'iPhone Safari'},matchMedia:()=>media});
 const events:any[]=[];const pwa=new PwaController(win as any,doc as any,(type,detail)=>events.push({type,...detail}));
 media.matches=true;media.dispatchEvent(new Event('change'));expect(pwa.snapshot().installAvailability).toBe('installed');
 pwa.dispose();const count=events.length;media.matches=false;media.dispatchEvent(new Event('change'));expect(events).toHaveLength(count);
});
