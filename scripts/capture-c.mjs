// Repeatable production-only visual/performance comparison; no state injection in the game.
import {chromium} from 'playwright';
import {build} from 'vite';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const phase=process.argv[2]??'after',folder=resolve(process.env.B6_OUTPUT??'docs/screenshots/milestone-c',phase);
mkdirSync(folder,{recursive:true});
const bundle=await build({configFile:false,logLevel:'silent',build:{write:false,minify:true,lib:{entry:resolve('tests/fixtures/b-profile.ts'),formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});
let code='';for(const r of Array.isArray(bundle)?bundle:[bundle])for(const item of r.output??[])if(item.type==='chunk')code=item.code;
const html=readFileSync('dist/index.html','utf8').replace(/<script\b[^>]*src="[^"]+"[^>]*><\/script>/,'<script type="module" src="/__b6.js"></script>');
const browser=await chromium.launch({headless:true}),receipts=[];
try{for(const [width,height] of [[390,844],[844,390],[1920,1080]]){
 const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/__b6.js',r=>r.fulfill({contentType:'text/javascript',body:code}));await page.route('**/__b6.html',r=>r.fulfill({contentType:'text/html',body:html}));
 const metric=async()=>JSON.parse(await page.locator('canvas').getAttribute('data-render')??'{}');
 const snapshot=async(scene)=>{
  await page.waitForTimeout(1000);
  const before=await metric();
  const times=await page.evaluate(()=>new Promise(resolve=>{let old=performance.now();const a=[];const frame=now=>{a.push(now-old);old=now;if(a.length===120)resolve(a.slice(1).sort((a,b)=>a-b));else requestAnimationFrame(frame);};requestAnimationFrame(frame);}));
  const metrics=await metric();if(metrics.terrain.rebuilds!==before.terrain.rebuilds)throw new Error('Idle chunk rebuild');
  const state=await page.locator('canvas').getAttribute('data-state');
  await page.screenshot({path:resolve(folder,`${scene}-${width}x${height}.png`)});
  receipts.push({scene,width,height,median:times[59],p95:times[113],metrics,state:state?JSON.parse(state):undefined,view:await page.locator('canvas').getAttribute('data-view')});
 };
 await page.goto((process.env.PROFILE_URL??'http://127.0.0.1:4187/'));await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.render);
 await snapshot('opening');
 // Real RAF throughout: Playwright's clock would synthesize misleading16ms samples.
 await page.keyboard.down('ArrowRight');await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.state).player.position.x>=175);await page.keyboard.up('ArrowRight');await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.state).player.position.y===288);
 await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.state).player.position.y<=192);await page.keyboard.up('ArrowUp');
 await snapshot('partial');
 await page.goto(new URL('__b6.html',process.env.PROFILE_URL??'http://127.0.0.1:4187/').href);await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.render);await snapshot('full');
 if(errors.length)throw new Error(errors.join('\n'));await context.close();
 console.log(`${phase}: ${width}x${height} captured`);
}}finally{await browser.close();}
writeFileSync(resolve(folder,'metrics.json'),JSON.stringify(receipts,null,2));
console.log(receipts.map(r=>`${r.scene} ${r.width}x${r.height}: median ${r.median}ms, p95 ${r.p95}ms, ${r.metrics.drawCalls} calls, ${r.metrics.triangles} triangles`).join('\n'));
