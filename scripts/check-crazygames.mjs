import {randomBytes} from 'node:crypto';
import {build,loadEnv,preview} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';

// The synthetic key is confined to an ignored test build, never the upload.
const fixture=process.argv.includes('--leaderboard');
const output=fixture?'.local/leaderboard-check':'dist';
const clientKey=fixture?randomBytes(32).toString('base64'):loadEnv('crazygames',process.cwd()).VITE_CRAZYGAMES_LEADERBOARD_KEY;
if(fixture) await build({mode:'crazygames',build:{outDir:output+'/crazygames'},
    define:{'import.meta.env.VITE_CRAZYGAMES_LEADERBOARD_KEY':JSON.stringify(clientKey)}});
const files=readdirSync(output+'/crazygames',{recursive:true}).map(f=>statSync(output+'/crazygames/'+f)).filter(f=>f.isFile());
const bytes=files.reduce((n,f)=>n+f.size,0);
assert.ok(files.length<=1500 && bytes<20000000);
console.log(files.length,bytes);
const server=await preview({build:{outDir:output},preview:{host:'127.0.0.1',port:4310,strictPort:true}});
const browser=await chromium.launch({channel:'chrome'});
try {
    const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true});
    page.setDefaultTimeout(9000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    let save=null,fail=false;
    await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js',route=>route.fulfill({contentType:'application/javascript',body:`
        window.events=[];window.scores=[];
        window.AudioContext=class extends AudioContext {constructor(){super();window.audio=this}};
        window.CrazyGames={SDK:{
            user:{submitScore(entry){window.scores.push(entry);if(window.offline) return Promise.reject(Error('offline'));},get systemInfo(){if(!events.includes('init'))throw Error();return {locale:'pt-BR'}}},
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
    const checkScore=async expected=>{
        if(!clientKey || !expected) {
            assert.deepEqual(await page.evaluate(()=>window.scores),[]);
            return;
        }
        await page.waitForFunction(()=>window.scores.length);
        const scores=await page.evaluate(()=>window.scores);
        assert.equal(scores.length,1);
        assert.equal(scores[0].score,expected);
        const payload=Buffer.from(scores[0].encryptedScore,'base64');
        const key=await crypto.subtle.importKey('raw',Buffer.from(clientKey,'base64'),'AES-GCM',false,['decrypt']);
        const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.subarray(0,12)},key,payload.subarray(12));
        assert.equal(new TextDecoder().decode(clear),String(expected));
    };
    await checkScore(0);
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
        await checkScore(4000);
    }
    await page.reload();
    await page.tap('#play');
    await page.evaluate(()=>{window.offline=true;});
    await tap('finish');
    await page.waitForSelector('[data-cmd=levels]');
    await checkScore(4000);
    save=await page.evaluate(()=>window.saved);
    assert.equal(JSON.parse(JSON.parse(save).expedition).s.ended,true);
    await page.reload();
    await page.tap('#play');
    await page.waitForSelector('[data-cmd=levels]');
    await checkScore(0);
    await tap('restart');
    await tap('resume');
    await tap('pause');
    await tap('finish');
    await page.waitForSelector('[data-cmd=levels]');
    await checkScore(0);
    // Stamina exhaustion keeps banked stars. Reopening the result and
    // advancing to the next mine must not submit the same attempt twice.
    book.s.energy=1;
    book.s.steps=4;
    book.s.money=5000;
    book.j.best[0]=10000;
    book.j.stars[0]=3;
    root.expedition=JSON.stringify(book);
    save=JSON.stringify(root);
    await page.reload();
    await page.tap('#play');
    await tap('resume');
    await page.keyboard.press('ArrowLeft');
    await page.waitForSelector('[data-cmd=levels]');
    await checkScore(5000);
    await tap('next');
    await page.waitForSelector('[data-cmd=resume]');
    await checkScore(5000);
    console.log(clientKey?'Encrypted score, offline finish, exhaustion, restored result and zero-star exclusions passed':'Unconfigured leaderboard stays inactive');
    fail=true;
    await page.reload();
    await tap('pause');
    assert.equal(await page.evaluate(()=>window.saved),undefined);
    assert.deepEqual(errors,[]);
    console.log('Direct entry, mute, FPS exclusion, saves, progress, ad callbacks and failed-load protection passed');
}finally{await browser.close();await server.close();}
