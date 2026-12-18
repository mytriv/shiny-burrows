import {test,expect} from '@playwright/test';
import {build} from 'vite';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
test.setTimeout(120000);
test('C active explosion/stacked-collapse budgets and repeated restart resource reuse',async({page},info)=>{
 const bundle=await build({configFile:false,logLevel:'silent',build:{write:false,minify:true,lib:{entry:resolve('tests/fixtures/c-stress.ts'),formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});let code='';for(const result of Array.isArray(bundle)?bundle:[bundle])if('output' in result)for(const item of result.output)if(item.type==='chunk')code=item.code;
 await page.route('**/__c-stress.js',r=>r.fulfill({contentType:'text/javascript',body:code}));await page.route('**/__c-stress.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#281317;color:white}#game{position:relative;width:100vw;height:calc(100dvh - 52px)}canvas{width:100%;height:100%}button{height:44px;min-width:110px}</style><div id="game"></div><button id="run">Run chain</button><button id="reset">Reset fixture</button><script type="module" src="/__c-stress.js"></script>'}));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});const receipts=[];
 for(const [width,height] of [[390,844],[844,390],[1920,1080]]){
  await page.setViewportSize({width:width??390,height:height??844});await page.goto('/__c-stress.html');await expect(page.locator('canvas')).toHaveAttribute('data-stress',/braced/);await page.waitForTimeout(500);
  await page.getByRole('button',{name:'Run chain',exact:true}).click();
  const sample=await page.evaluate(()=>new Promise<{intervals:number[];maxCalls:number;maxTriangles:number;maxParticles:number}>(resolve=>{const intervals:number[]=[];let old=performance.now(),maxCalls=0,maxTriangles=0,maxParticles=0;const frame=(now:number)=>{const m=JSON.parse(document.querySelector('canvas')?.getAttribute('data-render')??'{}');intervals.push(now-old);old=now;maxCalls=Math.max(maxCalls,m.drawCalls??0);maxTriangles=Math.max(maxTriangles,m.triangles??0);maxParticles=Math.max(maxParticles,m.particles??0);if(intervals.length===180)resolve({intervals:intervals.slice(1).sort((a,b)=>a-b),maxCalls,maxTriangles,maxParticles});else requestAnimationFrame(frame);};requestAnimationFrame(frame);}));
  const stress=()=>page.locator('canvas').getAttribute('data-stress').then(s=>JSON.parse(s??'{}'));await expect.poll(async()=>(await stress()).tick).toBeGreaterThanOrEqual(240);const final=await stress();expect(final.explosions).toBe(3);expect(final.collapses).toBeGreaterThan(0);expect(final.status).toBe('playing');expect(final.rocks.find((r:{id:string})=>r.id==='braced')?.position.y).toBe(128);
  expect(sample.maxCalls).toBeLessThan(90);expect(sample.maxTriangles).toBeLessThan(150000);expect(sample.maxParticles).toBeLessThanOrEqual(48);
  await page.screenshot({path:info.outputPath(`C-stress-${width}x${height}.png`)});
  const metric=async()=>JSON.parse(await page.locator('canvas').getAttribute('data-render')??'{}');await page.getByRole('button',{name:'Reset fixture',exact:true}).click();await page.waitForTimeout(100);const before=await metric();for(let i=0;i<10;i++){await page.getByRole('button',{name:'Reset fixture',exact:true}).click();await page.waitForTimeout(35);}const after=await metric();expect(after.geometries).toBe(before.geometries);expect(after.textures).toBe(before.textures);expect(after.particles).toBe(0);expect(after.pixelRatio).toBeLessThanOrEqual(1.5);
  receipts.push({width,height,median:sample.intervals[89],p95:sample.intervals[170],...sample,metrics:after,final});
 }
 writeFileSync(info.outputPath('C-stress-profile.json'),JSON.stringify(receipts,null,2));expect(errors).toEqual([]);
 // Preserve diagnostic timings before applying the unchanged production interval limit.
 for(const r of receipts)expect(r.median).toBeLessThan(34);
});
