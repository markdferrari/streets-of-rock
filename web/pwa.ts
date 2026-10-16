/** Browser-only state; never a prerequisite for selection or simulation. */
export type PwaState={launchMode:'browser'|'standalone'|'fullscreen-installed'|'editor';fullscreenSupported:boolean;fullscreenActive:boolean;requestState:'idle'|'pending'|'active'|'denied'|'unsupported';automaticAttempted:boolean;automaticSuppressed:boolean;installAvailability:'installed'|'offer-available'|'manual-help';guidance:string;help:string};
export const defaultPwa=():PwaState=>({launchMode:'browser',fullscreenSupported:false,fullscreenActive:false,requestState:'idle',automaticAttempted:false,automaticSuppressed:false,installAvailability:'manual-help',guidance:'',help:''});
type InstallOffer=Event & {prompt():Promise<unknown>;userChoice:Promise<{outcome:string}>};
export class PwaController {
 private state=defaultPwa();
 private offer:InstallOffer|null=null;
 private disposed=false;
 private cleanups:(()=>void)[]=[];
 constructor(private win:Window,private doc:Document,private emit:(type:string,detail:Record<string,unknown>)=>void){
  const standalone=win.matchMedia('(display-mode: standalone)'),fullscreen=win.matchMedia('(display-mode: fullscreen)');
  const observe=()=>{
   this.state.launchMode=standalone.matches||(win.navigator as Navigator & {standalone?:boolean}).standalone?'standalone':fullscreen.matches&&!doc.fullscreenElement?'fullscreen-installed':this.state.launchMode==='fullscreen-installed'?'fullscreen-installed':'browser';
   if(this.state.launchMode!=='browser')this.state.installAvailability='installed';
   this.publish();
  };
  this.state.fullscreenSupported=!!doc.fullscreenEnabled&&typeof doc.documentElement.requestFullscreen==='function';
  const onFullscreen=()=>{const previous=this.state.fullscreenActive;this.state.fullscreenActive=!!doc.fullscreenElement;
   if(this.state.fullscreenActive)this.state.requestState='active';
   if(previous&&!this.state.fullscreenActive){this.state.automaticSuppressed=true;this.state.requestState='idle';this.emit('fullscreenExited',{});}
   this.publish();
  };
  this.listen(doc,'fullscreenchange',onFullscreen);
  for(const q of [standalone,fullscreen])this.listen(q,'change',observe);
  this.listen(win,'beforeinstallprompt',event=>{event.preventDefault();this.offer=event as InstallOffer;if(this.state.installAvailability!=='installed')this.state.installAvailability='offer-available';this.publish();});
  this.listen(win,'appinstalled',()=>{this.offer=null;this.state.installAvailability='installed';this.state.guidance='';this.publish();});
  observe();
 }
 snapshot():PwaState{return {...this.state};}
 private listen(target:EventTarget,type:string,callback:EventListener){target.addEventListener(type,callback);this.cleanups.push(()=>target.removeEventListener(type,callback));}
 private publish(){if(!this.disposed)this.emit('pwaStatus',{pwa:this.snapshot()});}
 activate(id:string){
  if(this.disposed)return;
  if(id==='dismiss-pwa'||id==='close-install-help'){this.state.guidance='';this.publish();return;}
  if(id==='install-help'||id==='install-app'){
   if(this.state.installAvailability==='installed')return;
   if(id==='install-app'&&this.offer){const offer=this.offer;this.offer=null;this.state.installAvailability='manual-help';
    try{const pending=offer.prompt();void Promise.resolve(pending).then(()=>offer.userChoice).catch(()=>{}).then(()=>this.publish());}catch{this.help();}this.publish();
   }else this.help();
   return;
  }
  if(id!=='play'&&id!=='enter-fullscreen')return;
  if(this.state.launchMode!=='browser'||this.state.fullscreenActive||this.state.requestState==='pending')return;
  if(id==='play'&&(this.state.automaticAttempted||this.state.automaticSuppressed))return;
  this.state.automaticAttempted=true;
  this.state.fullscreenSupported=!!this.doc.fullscreenEnabled&&typeof this.doc.documentElement.requestFullscreen==='function';
  if(!this.state.fullscreenSupported){this.state.requestState='unsupported';this.state.automaticSuppressed=true;this.state.guidance='Fullscreen unavailable. Play here or install from Home.';this.publish();return;}
  this.state.requestState='pending';
  // Invoke inside the trusted DOM handler, before any asynchronous boundary.
  try{const pending=this.doc.documentElement.requestFullscreen();void Promise.resolve(pending).catch(()=>this.denied());}catch{this.denied();}
  this.publish();
 }
 private denied(){if(this.disposed)return;this.state.requestState='denied';this.state.automaticSuppressed=true;this.state.guidance='Fullscreen declined. Play here or try Enter fullscreen.';this.publish();}
 private help(){
  const ua=this.win.navigator.userAgent;
  this.state.help=/iPhone|iPad|iPod/i.test(ua)?'In Safari, open Share, choose Add to Home Screen, and enable Open as Web App if offered. Then launch the game icon.':/Android/i.test(ua)?'In Chrome, open the menu and choose Install app or Add to Home screen, then launch the game icon.':'Open this game in Safari on iPhone or Chrome on Android. Use the browser menu to add it to your Home Screen where supported.';
  if(/FBAN|FBAV|Instagram|; wv\)/i.test(ua))this.state.help='Open this link in Safari or Chrome first. '+this.state.help;
  this.state.guidance='install-help';this.publish();
 }
 dispose(){this.disposed=true;this.offer=null;for(const fn of this.cleanups)fn();this.cleanups=[];}
}
