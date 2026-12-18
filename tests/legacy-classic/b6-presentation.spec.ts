import {test,expect,type Page} from '@playwright/test';
import type {GameState} from '../../src/core/model';
import {stubPlayablesSdk} from './playables-sdk-route';
test.setTimeout(90000);
const sizes=[[390,844],[844,390],[1920,1080],[1280,720],[768,1024]] as const;
async function state(page:Page):Promise<GameState>{return JSON.parse(await page.locator('canvas').getAttribute('data-state')??'{}') as GameState;}
async function data(page:Page,name:string){return JSON.parse(await page.locator('canvas').getAttribute('data-'+name)??'{}');}
async function advance(page:Page,n=1){await page.clock.runFor(n*1000/60+1);}
async function until(page:Page,predicate:(s:GameState)=>boolean){for(let i=0;i<700;i++){await advance(page);if(predicate(await state(page)))return;}throw new Error('B6 route stuck');}
async function boot(page:Page,width:number,height:number){await page.setViewportSize({width,height});await page.clock.install({time:new Date('2026-10-24T00:00:00Z')});await page.clock.pauseAt(new Date('2026-10-24T00:00:01Z'));await stubPlayablesSdk(page);await page.goto('/?classic');await until(page,s=>s.player.grounded);await advance(page,90);}
for(const [width,height] of sizes)test(`B6 prominent square world and usable controls ${width}x${height}`,async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await boot(page,width,height);
 const main=await page.locator('main').boundingBox(),canvas=await page.locator('canvas').boundingBox(),m=await data(page,'render');
 expect(main?.width).toBeGreaterThanOrEqual(width*.99);expect(main?.height).toBeGreaterThanOrEqual(height*.99);expect(canvas?.height).toBeGreaterThan(height*.60);
 expect(m.tileWidth).toBe(m.tileHeight);expect(m.tileWidth).toBeGreaterThanOrEqual(width>=1900?160:64);expect(m.moleWidth).toBeLessThanOrEqual(20);expect(m.moleHeight).toBeLessThanOrEqual(26);
 for(const box of await page.locator('button:visible').evaluateAll(items=>items.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};}))){expect(box.w).toBeGreaterThanOrEqual(44);expect(box.h).toBeGreaterThanOrEqual(44);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.x+box.w).toBeLessThanOrEqual(width);expect(box.y+box.h).toBeLessThanOrEqual(height);}
 await page.screenshot({path:info.outputPath('B6-layout.png')});expect(errors).toEqual([]);
});
test('B6 dynamic resize preserves Core, discovery, square framing and warmed GPU resources',async({page})=>{
 await boot(page,1920,1080);const before=await state(page),initial=await data(page,'render');
 let warm:{geometries:number;textures:number}|undefined;
 for(let round=0;round<2;round++){for(const [width,height] of sizes){await page.setViewportSize({width,height});await advance(page,30);const s=await state(page),m=await data(page,'render');expect(s.player.position).toEqual(before.player.position);expect(s.discovered).toEqual(before.discovered);expect(s.ladders).toEqual(before.ladders);expect(s.wallet).toBe(before.wallet);expect(m.tileWidth).toBe(m.tileHeight);expect(m.terrain.rebuilds).toBe(initial.terrain.rebuilds);expect(m.pixelRatio).toBeLessThanOrEqual(1.5);}
  const m=await data(page,'render');if(round===0)warm={geometries:m.geometries,textures:m.textures};else expect({geometries:m.geometries,textures:m.textures}).toEqual(warm);
 }
});
test('B6 turning to mine on a suspended ladder does not swing the settled camera',async({page})=>{
 await boot(page,844,390);await page.keyboard.down('ArrowRight');await until(page,s=>s.player.position.x>=176);await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowDown');await until(page,s=>s.player.position.y===288);await page.keyboard.up('ArrowDown');
 await page.keyboard.down('ArrowUp');await until(page,s=>s.player.position.y===224);await page.keyboard.up('ArrowUp');await advance(page,180);
 const before=await data(page,'view'),s=await state(page);expect(s.player.climbing).toBe(true);
 await page.keyboard.down('ArrowLeft');await advance(page,5);await page.keyboard.up('ArrowLeft');await page.keyboard.down('ArrowRight');await advance(page,5);await page.keyboard.up('ArrowRight');
 expect((await state(page)).player.position).toEqual(s.player.position);expect((await state(page)).ladders).toEqual(s.ladders);const after=await data(page,'view');expect(after.x).toBeCloseTo(before.x,5);expect(after.y).toBeCloseTo(before.y,5);
});
test('B6 released Down keeps the player on the manual ladder cell without passive falling',async({page})=>{
 await boot(page,844,390);await page.keyboard.down('ArrowRight');await until(page,s=>s.player.position.x>=176);await page.keyboard.up('ArrowRight');await page.keyboard.down('ArrowDown');await until(page,s=>s.player.position.y===288);await page.keyboard.up('ArrowDown');
 await advance(page,14);
 const stable=await state(page);expect(stable.player.grounded).toBe(true);expect(stable.player.velocity.y).toBe(0);
 for(let i=0;i<60;i++){await advance(page);expect((await state(page)).player.position).toEqual(stable.player.position);}
 expect(['fall','land']).not.toContain(await page.locator('canvas').getAttribute('data-animation'));
});
