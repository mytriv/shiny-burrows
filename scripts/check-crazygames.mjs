import {preview} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';

const files=readdirSync('dist/crazygames',{recursive:true}).map(f=>statSync('dist/crazygames/'+f)).filter(f=>f.isFile());
const bytes=files.reduce((n,f)=>n+f.size,0);
assert.ok(files.length<=1500 && bytes<20000000);
console.log(files.length,bytes);
const server=await preview({preview:{host:'127.0.0.1',port:4310,strictPort:true}});
const browser=await chromium.launch({channel:'chrome'});
try {
    const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true});
    page.setDefaultTimeout(9000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    let save=null,fail=false;
    await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js',route=>route.fulfill({contentType:'application/javascript',body:`
        window.events=[];
        window.AudioContext=class extends AudioContext {constructor(){super();window.audio=this}};
        window.CrazyGames={SDK:{
            user:{get systemInfo(){if(!events.includes('init'))throw Error();return {locale:'pt-BR'}}},
            init:async()=>events.push('init'),
            game:{settings:{muteAudio:true},addSettingsChangeListener:f=>window.settings=f,
                loadingStart:()=>events.push('loading'),loadingStop:()=>events.push('loaded'),
                gameplayStart:()=>events.push('start'),gameplayStop:()=>events.push('stop'),
                reportGameCompletedPercentage:n=>events.push(n),happytime:()=>events.push('happy')},
            data:{getItem:()=>{if(${fail})throw Error();return ${JSON.stringify(save)}},setItem:(k,v)=>window.saved=v},
            ad:{requestAd:(kind,cb)=>{window.ad=cb;events.push(kind)}}
        }};
    `}));
    const tap=id=>page.tap('[data-cmd='+id+']');
    await page.goto(server.resolvedUrls.local[0]+'crazygames/?pref-fps=on');
    await page.waitForSelector('#rush.in-mine');
    assert.deepEqual(await page.evaluate(()=>events),['init','loading','loaded',0,'start']);
    await tap('pause');
    assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
    await tap('settings');
    await page.tap('#chooseLanguage');
    await page.tap('#languages [lang=ja]');
    assert.equal(await page.locator('#fps,[name=fps],[data-cmd=fps],#switch').count(),0);
    assert.equal(await page.evaluate(()=>!!window.audio),false);
    await page.evaluate(()=>settings({muteAudio:false}));
    await page.tap('#options button');
    await tap('resume');
    await page.waitForFunction(()=>window.audio?.state==='running');
    await page.evaluate(()=>settings({muteAudio:true}));
    await page.waitForFunction(()=>window.audio.state==='suspended');
    await tap('pause');
    assert.equal(await page.evaluate(()=>events.at(-1)),'stop');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    const root=JSON.parse(await page.evaluate(()=>window.saved));
    assert.equal(root.expeditionSettings.language,'ja');
    const book=JSON.parse(root.expedition);
    book.s.money=4000;
    book.guide={seen:[],offered:1};
    root.expedition=JSON.stringify(book);
    save=JSON.stringify(root);
    for(const filled of [false,true]){
        await page.reload();
        await page.tap('#play');
        assert.equal(await page.locator('html').getAttribute('lang'),'ja');
        await tap('next');
        await page.waitForFunction(()=>window.ad);
        assert.equal(await page.evaluate(()=>document.querySelector('#rush').inert),true);
        if(filled) await page.evaluate(()=>{ad.adStarted();ad.adFinished()});
        else await page.evaluate(()=>ad.adError());
        await tap('resume');
        assert.equal(await page.evaluate(()=>events.at(-1)),'start');
        assert.ok(await page.evaluate(()=>events.includes(1)));
    }
    fail=true;
    await page.reload();
    await tap('pause');
    assert.equal(await page.evaluate(()=>window.saved),undefined);
    assert.deepEqual(errors,[]);
    console.log('Direct entry, mute, FPS exclusion, saves, progress, ad callbacks and failed-load protection passed');
}finally{await browser.close();await server.close();}
