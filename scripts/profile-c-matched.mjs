import {build} from 'vite';
import {chromium} from 'playwright';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const folder='docs/screenshots/milestone-c/matched';mkdirSync(folder,{recursive:true});
const data=readFileSync('docs/testing/c-matched-states.json','utf8'),html=readFileSync('.local/c-baseline/dist/index.html','utf8').replace(/<script\b[^>]*src="[^"]+"[^>]*><\/script>/,'<script type="module" src="/__c-matched.js"></script>');
const browser=await chromium.launch({headless:true}),receipts=[];
try{for(const phase of ['before','after']){
 const bundle=await build({configFile:false,logLevel:'silent',plugins:phase==='before'?[{name:'preserved-b6-renderer',resolveId(source,importer){if(importer?.replaceAll('\\','/').endsWith('/tests/fixtures/c-matched.ts')&&source==='../../src/presentation/three/ThreeWorld')return resolve('.local/c-baseline/src/presentation/three/ThreeWorld.ts');}}]:[],build:{write:false,minify:true,lib:{entry:resolve('tests/fixtures/c-matched.ts'),formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});let code='';for(const r of Array.isArray(bundle)?bundle:[bundle])for(const item of r.output??[])if(item.type==='chunk')code=item.code;
 for(const [width,height] of [[390,844],[844,390],[1920,1080]])for(const [index,scene] of ['opening','partial','full'].entries()){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();await page.route('**/__c-matched.js',r=>r.fulfill({contentType:'text/javascript',body:code}));await page.route('**/__c-states.json',r=>r.fulfill({contentType:'application/json',body:data}));await page.route('**/__c-matched.html**',r=>r.fulfill({contentType:'text/html',body:html}));
  await page.goto(`http://127.0.0.1:4192/__c-matched.html?scene=${index}`);await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.render);await page.waitForTimeout(800);
  const times=await page.evaluate(()=>new Promise(resolve=>{const values=[];let old=performance.now();const frame=now=>{values.push(now-old);old=now;if(values.length===120)resolve(values.slice(1).sort((a,b)=>a-b));else requestAnimationFrame(frame);};requestAnimationFrame(frame);}));const metrics=JSON.parse(await page.locator('canvas').getAttribute('data-render'));
  receipts.push({phase,scene,width,height,median:times[59],p95:times[113],metrics});await context.close();
 }
 console.log(phase+' identical-state comparison captured');
}}finally{await browser.close();}
writeFileSync(folder+'/metrics.json',JSON.stringify(receipts,null,2));
for(const a of receipts.filter(r=>r.phase==='after')){const b=receipts.find(r=>r.phase==='before'&&r.width===a.width&&r.height===a.height&&r.scene===a.scene);for(const key of ['drawCalls','triangles','pixelRatio','tileWidth','tileHeight'])if(a.metrics[key]!==b.metrics[key])throw Error('Unmatched geometry/buffer: '+key);console.log(`${a.scene} ${a.width}x${a.height}: ${b.median.toFixed(1)} → ${a.median.toFixed(1)}ms, calls ${a.metrics.drawCalls}`);}
