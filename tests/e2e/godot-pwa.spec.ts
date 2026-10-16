import {test,expect} from '@playwright/test';
import {game,selectDuo} from './helpers/godot';
test.beforeEach(async({page})=>{await page.setViewportSize({width:844,height:390});});
test('Home Play uses a real gesture, requests the whole document once and enters selection',async({page})=>{
 await page.addInitScript(()=>{(window as any).__requests=[];Object.defineProperty(document,'fullscreenEnabled',{get:()=>true});Element.prototype.requestFullscreen=()=>{(window as any).__requests.push(navigator.userActivation.isActive);return Promise.reject(new Error('test denial'));};});
 await page.goto('/');await expect(page.getByRole('button',{name:'Play',exact:true})).toBeAttached({timeout:60000});
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>game(page).then(s=>s.phase)).toBe('selecting');
 expect(await page.evaluate(()=>(window as any).__requests)).toEqual([true]);
 await expect(page.getByRole('button',{name:'Dismiss message'})).toBeAttached();
});
test('cancelled or dragged Play never selects; keyboard activates once',async({page})=>{
 await page.goto('/');const play=page.getByRole('button',{name:'Play',exact:true});await expect(play).toBeAttached({timeout:60000});
 const box=(await play.boundingBox())!;await page.mouse.move(box.x+15,box.y+15);await page.mouse.down();await page.mouse.move(box.x+40,box.y+15);await page.mouse.up();expect((await game(page)).phase).toBe('home');
 await play.focus();await page.keyboard.press('Enter');await expect.poll(()=>game(page).then(s=>s.phase)).toBe('selecting');
});
test('manual installation help is optional and dismissible',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'Installation help'})).toBeAttached({timeout:60000});
 await page.getByRole('button',{name:'Installation help'}).focus();await page.keyboard.press('Enter');
 await expect(page.getByRole('button',{name:'Close installation help'})).toBeAttached();
 await page.getByRole('button',{name:'Close installation help'}).focus();await page.keyboard.press('Enter');
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>game(page).then(s=>s.phase)).toBe('selecting');
});
test('installed mode suppresses installation prompts and skips tab fullscreen',async({page})=>{
 await page.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=q=>{const result=original(q);if(q==='(display-mode: standalone)')Object.defineProperty(result,'matches',{value:true});return result;};});
 await page.goto('/');await expect(page.getByRole('button',{name:'Play',exact:true})).toBeAttached({timeout:60000});
 await expect(page.getByRole('button',{name:'Installation help'})).toHaveCount(0);await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>game(page).then(s=>s.phase)).toBe('selecting');
});
for(const size of [{width:667,height:375},{width:915,height:412}])test(`core screens and resized platform hit targets fit ${size.width}`,async({page})=>{
 await page.setViewportSize(size);await page.goto('/');await expect(page.getByRole('button',{name:'Play',exact:true})).toBeAttached({timeout:60000});
 const fits=async()=>expect(await page.locator('#semantics button:not([hidden])').evaluateAll(elements=>elements.every(el=>{const r=el.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}))).toBe(true);
 await fits();await page.setViewportSize({width:size.width-10,height:size.height});await fits();
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>game(page).then(s=>s.phase)).toBe('selecting');await fits();
 for(const name of ['Cow','Cow','Crow','Crow']){await page.getByRole('button',{name,exact:true}).focus();await page.keyboard.press('Enter');}
 await expect.poll(()=>game(page).then(s=>s.phase),{timeout:10000}).toBe('running');await fits();
 await page.getByRole('button',{name:'Pause',exact:true}).focus();await page.keyboard.press('Enter');await expect.poll(()=>game(page).then(s=>s.phase)).toBe('paused');await fits();
 await page.getByRole('button',{name:'Resume',exact:true}).focus();await page.keyboard.press('Enter');
 await page.evaluate(()=>(window as any).__sorTest.command('victory'));await expect.poll(()=>game(page).then(s=>s.phase)).toBe('victory');await fits();
});
test('portrait Home provides a rotate cue and disabled Play',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('heading',{name:'Rotate your device to landscape'})).toBeAttached({timeout:60000});
 await expect(page.getByRole('button',{name:'Play',exact:true})).toBeDisabled();
});
