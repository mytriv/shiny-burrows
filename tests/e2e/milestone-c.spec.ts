import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {route} from '../levels/v3-routes';
import type {GameState} from '../../src/core/model';
import {boulderPositionAt} from '../../src/core/boulders';
import {playerPositionAt} from '../../src/core/traversal';
import {overlaps,playerBox,rockBox} from '../../src/core/world';
import {stubPlayablesSdk} from './playables-sdk-route';
test.setTimeout(240000);
async function state(page:Page):Promise<GameState>{return JSON.parse(await page.locator('canvas').getAttribute('data-state')??'{}') as GameState;}
async function advance(page:Page,n=2){await page.clock.runFor(n*1000/60+1);}
async function until(page:Page,p:(s:GameState)=>boolean,step=2){for(let i=0;i<3500;i++){const current=await state(page);if(current.player&&p(current))return;await advance(page,step);}throw new Error('C route stuck '+JSON.stringify(await state(page)));}
const codes={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'} as const;
const labels={left:'Move left',right:'Move right',up:'Climb up',down:'Dig or descend one cell'} as const;
type Direction=keyof typeof codes;
class Controls {
 private points=new Map<Direction,{id:number;x:number;y:number}>();private mouse=false;
 constructor(private page:Page,private mode:'keyboard'|'mouse'|'touch',private cdp:Awaited<ReturnType<BrowserContext['newCDPSession']>>){}
 async hold(direction:Direction){if(this.mode==='keyboard'){await this.page.keyboard.down(codes[direction]);return;}const b=await this.page.getByRole('button',{name:labels[direction],exact:true}).boundingBox();if(!b)throw Error('Button');const point={id:{left:1,right:2,up:3,down:4}[direction],x:b.x+b.width/2,y:b.y+b.height/2};
  if(this.mode==='mouse'){await this.page.mouse.move(point.x,point.y);await this.page.mouse.down();this.mouse=true;}else{this.points.set(direction,point);await this.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[...this.points.values()]});}}
 async release(){for(const code of Object.values(codes))await this.page.keyboard.up(code);if(this.mouse){await this.page.mouse.up();this.mouse=false;}if(this.points.size){this.points.clear();await this.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}}
 async side(direction:'left'|'right',grip=false){if(grip&&this.mode!=='mouse')await this.hold('down');await this.hold(direction);}
 async tap(name:string){const button=this.page.getByRole('button',{name,exact:true});if(this.mode==='touch')await button.tap();else await button.click();await advance(this.page);}
}
async function previousLevels(page:Page,count:number){for(let index=0;index<count;index++){
 for(const action of route(index)){
  if((await state(page)).status==='won')break;
  if(action.kind!=='walk'&&action.kind!=='down')continue;
  const left=(await state(page)).player.position.x>action.value,key=action.kind==='walk'?(left?'ArrowLeft':'ArrowRight'):'ArrowDown';await page.keyboard.down(key);
  await until(page,s=>s.status==='won'||(action.kind==='walk'?(left?s.player.position.x<=action.value:s.player.position.x>=action.value):s.player.position.y>=action.value&&s.player.grounded),6);await page.keyboard.up(key);
 }
 expect((await state(page)).status).toBe('won');await page.getByRole('button',{name:'Next mine',exact:true}).click();await advance(page,15);
}}
async function pocket(page:Page,c:Controls,index:number){
 const x=index===0?176:index===1?304:272;await c.hold('right');await until(page,s=>s.player.position.x>=x);await c.release();
 if(index===0){await until(page,s=>s.player.position.y===288);await c.hold('up');await until(page,s=>s.player.position.y===224);await c.release();await advance(page,14);}
 else {await c.hold('down');await until(page,s=>s.player.position.y>=(index===1?352:416));await c.release();}
 const id=index===0?'first-burrow-7-6':index===1?'amber-hollow-10-10':'golden-depths-7-12',side=index===2?'left':'right';
 await c.side(side,index===2);await until(page,s=>s.collectedLootIds.includes(id),1);await c.release();return side;
}
for(const [index,mode,width,height] of [[0,'keyboard',1920,1080],[1,'mouse',844,390],[2,'touch',390,844]] as const)test(`C Story ${index+1}: real ${mode} hazard, temporal contact, restart and optional tool`,async({page,context},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});await page.setViewportSize({width,height});await page.clock.install({time:new Date('2026-10-25T00:00:00Z')});await page.clock.pauseAt(new Date('2026-10-25T00:00:01Z'));await stubPlayablesSdk(page);await page.goto('/?classic');await until(page,s=>s.player.grounded);await previousLevels(page,index);
 const entry=await state(page),c=new Controls(page,mode,await context.newCDPSession(page)),side=await pocket(page,c,index);
 expect((await state(page)).boulders.some(b=>b.warningTicks>0)).toBe(true);await page.screenshot({path:info.outputPath('C-warning.png')});
 await c.side(side,index===2);await until(page,s=>s.status==='failed',1);await c.release();
 const dead=await state(page),at=dead.tick-1;expect(dead.boulders.some(b=>overlaps(rockBox(boulderPositionAt(b,at)),playerBox(playerPositionAt(dead,at))))).toBe(true);
 await page.screenshot({path:info.outputPath('C-contact.png')});await c.tap('Restart');await until(page,s=>s.player.grounded);const reset=await state(page);expect(reset.wallet).toBe(entry.wallet);expect(reset.supports).toEqual([]);expect(reset.explosives).toEqual([]);expect(reset.boulders.every(b=>!b.fallTo&&!b.falling)).toBe(true);
 if(index<2){
  await pocket(page,c,index);await c.tap('Choose equipment · Platform');await c.tap('Π Support');await c.tap('Buy support 6');await c.tap('Place support');await advance(page,60);
  const braced=await state(page);expect(braced.supports).toHaveLength(1);expect(braced.boulders.some(b=>b.warningTicks>0)).toBe(false);expect(braced.status).toBe('playing');await page.screenshot({path:info.outputPath('C-support.png')});
  await c.hold('right');await until(page,s=>s.player.position.x===braced.player.position.x+32,1);await c.release();await advance(page,14);expect((await state(page)).status).toBe('playing');expect((await state(page)).ladders).toEqual(braced.ladders);await page.screenshot({path:info.outputPath('C-arch-route.png')});
  await c.hold('left');await until(page,s=>s.player.position.x===braced.player.position.x,1);await c.release();await advance(page,14);expect((await state(page)).status).toBe('playing');
 }else{
  await c.hold('right');await until(page,s=>s.player.position.x>=144);await c.release();await c.hold('down');await until(page,s=>s.player.position.y>=384);await c.release();await advance(page,14);
  await c.tap('Choose equipment · Platform');await c.tap('● Charge');await page.screenshot({path:info.outputPath('C-blast-preview.png')});await c.tap('Buy charge 10');await c.tap('Place charge');expect((await state(page)).explosives).toHaveLength(1);
  const planted=await state(page);await page.keyboard.press('Escape');await advance(page,180);expect((await state(page)).tick).toBe(planted.tick);expect((await state(page)).explosives).toEqual(planted.explosives);await page.keyboard.press('Escape');
  await c.hold('right');await until(page,s=>s.player.position.x>=176);await c.release();await until(page,s=>s.explosives?.length===0,1);await page.screenshot({path:info.outputPath('C-explosion-chain.png')});await advance(page,90);expect((await state(page)).status).toBe('playing');expect((await state(page)).player.position.y).toBeGreaterThanOrEqual(448);await page.screenshot({path:info.outputPath('C-chain-settled.png')});
  await c.hold('up');await until(page,s=>s.player.position.y<=384);await c.release();await advance(page,14);expect((await state(page)).status).toBe('playing');expect((await state(page)).collectedLootIds).not.toContain('golden-depths-7-12');await page.screenshot({path:info.outputPath('C-shortcut-return.png')});
 }
 const render=JSON.parse(await page.locator('canvas').getAttribute('data-render')??'{}');expect(render.drawCalls).toBeLessThan(90);expect(render.triangles).toBeLessThan(150000);expect(render.particles).toBeLessThanOrEqual(48);expect(render.tileWidth).toBe(render.tileHeight);expect(render.moleWidth).toBeLessThanOrEqual(20);expect(render.moleHeight).toBeLessThanOrEqual(26);
 writeFileSync(info.outputPath('C-scenario.json'),JSON.stringify({index,mode,render,state:await state(page)},null,2));expect(errors).toEqual([]);
});
