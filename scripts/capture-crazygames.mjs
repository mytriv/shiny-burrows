import {preview} from 'vite';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const out='dist/crazygames-media/';
mkdirSync(out,{recursive:true});
buildSync({entryPoints:['src/core/expedition.ts'],bundle:true,format:'cjs',platform:'node',outfile:'.local/capture-core.cjs'});
const {journal,enter,tick,mines}=createRequire(import.meta.url)('../.local/capture-core.cjs');
const j=journal(),m=mines[0],s=enter(m,j);
for (const d of [...Array(6).fill(1),...Array(5).fill(m.w)]){
    tick(m,s,j,d);
    while(s.left)tick(m,s,j);
}
const save=JSON.stringify({expedition:JSON.stringify({version:1,j,s}),expeditionSettings:{tips:false}});
const server=await preview({preview:{host:'127.0.0.1',port:4312,strictPort:true}});
const browser=await chromium.launch({channel:'chrome'});
try{
for(const [name,width,height] of [['square',800,800],['landscape',1920,1080],['portrait',800,1200]]){
    const page=await browser.newPage({viewport:{width,height}});
    page.on('pageerror',console.error);
    await page.route('https://sdk.crazygames.com/**',r=>r.fulfill({contentType:'application/javascript',body:`
    window.CrazyGames={SDK:{init:async()=>{},game:{settings:{muteAudio:true},addSettingsChangeListener(){},gameplayStart(){},gameplayStop(){},loadingStart(){},loadingStop(){},reportGameCompletedPercentage(){}},data:{getItem:()=>${JSON.stringify(save)},setItem(){}}}};`}));
    await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(name,args){
            return original.call(this,name,name==='webgl2'?{...args,preserveDrawingBuffer:true}:args);
        };
    });
    await page.goto(server.resolvedUrls.local[0]+'crazygames/');
    await page.waitForSelector('#play');
    const wide=width>height;
    const style=await page.addStyleTag({content:`
    #settings,#controls{display:none!important}
    #menu:after{background:radial-gradient(ellipse at center,transparent 47%,#30102380)}
    #menu canvas{transform:translateY(${wide?1:14}%) scale(${wide?1.32:1.55});transform-origin:${wide?'72%':'50%'} 50%}
    #menu #logo{top:${wide?'28%':'4%'};left:${wide?'27%':'50%'};width:${wide?'47%':width===height?'64%':'92%'};margin:0}
    `});
    await page.waitForTimeout(780);
    const cover=await page.screenshot({path:out+name+'.png'});
    console.log(name,cover.length);
    if(name!=='square'&&!process.argv.includes('--covers')){
        await style.evaluate(el=>el.remove());
        await page.setViewportSize(wide?{width:1280,height:812}:{width:720,height:1177});
        await page.click('#play');
        await page.click('[data-cmd=resume]');
        await page.waitForSelector('#rush.in-mine');
        const result=await page.evaluate(async({src,wide})=>{
            const canvas=document.createElement('canvas');
            canvas.width=wide?1920:1080;canvas.height=wide?1080:1620;
            const ctx=canvas.getContext('2d');
            const cover=new Image();cover.src=src;await cover.decode();
            const mimeType=['video/mp4;codecs=avc1.420033','video/mp4','video/webm;codecs=vp9'].find(t=>MediaRecorder.isTypeSupported(t));
            const recorder=new MediaRecorder(canvas.captureStream(30),{mimeType,videoBitsPerSecond:6500000});
            const chunks=[];
            recorder.ondataavailable=e=>chunks.push(e.data);
            const done=new Promise(resolve=>recorder.onstop=resolve);
            const shaft=document.querySelector('#shaft'),layers=shaft.querySelectorAll('canvas');
            ctx.drawImage(cover,0,0,canvas.width,canvas.height);
            recorder.start();
            const start=performance.now(),initial=Number(shaft.dataset.turn);
            let held='';
            function hold(key){
                if(held===key)return;
                if(held)window.dispatchEvent(new KeyboardEvent('keyup',{key:held}));
                held=key;
                if(key)window.dispatchEvent(new KeyboardEvent('keydown',{key}));
            }
            await new Promise(resolve=>{
                function draw(){
                    const t=performance.now()-start;
                    if(t>17500){hold('');resolve();return;}
                    if(t>550){
                        const n=Number(shaft.dataset.turn)-initial;
                        hold(n<3?'ArrowDown':n<13?'ArrowLeft':n<15?'ArrowRight':n<20?'ArrowUp':'ArrowLeft');
                        for(const layer of layers)ctx.drawImage(layer,0,0,canvas.width,canvas.height);
                    }else ctx.drawImage(cover,0,0,canvas.width,canvas.height);
                    requestAnimationFrame(draw);
                }
                draw();
            });
            recorder.stop();await done;
            const reader=new FileReader();
            const data=new Promise(resolve=>reader.onload=()=>resolve(reader.result));
            reader.readAsDataURL(new Blob(chunks));
            return {url:await data,mimeType,turns:Number(shaft.dataset.turn)-initial};
        },{src:'data:image/png;base64,'+cover.toString('base64'),wide});
        const bytes=Buffer.from(result.url.split(',')[1],'base64');
        console.log(result.mimeType,bytes.length,result.turns);
        writeFileSync(out+name+(result.mimeType.startsWith('video/mp4')?'.mp4':'.webm'),bytes);
    }
    await page.close();
}
}finally{await browser.close();await server.close();}
