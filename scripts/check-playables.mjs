// Run after npm run build:playables. Optional argument points to a live /playables/ directory.
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { preview } from 'vite';
if (!process.argv[2]) {
    const assets = 'dist/playables/assets/';
    for (const file of readdirSync(assets).filter(name=>name.endsWith('.js'))) {
        assert.ok(statSync(assets + file).size < 512 * 1024, file + ' exceeds the 512 KiB recommendation');
    }
}
const server = process.argv[2] ? null : await preview({preview:{host:'127.0.0.1',port:4298,strictPort:true}});
const url = process.argv[2] ?? server.resolvedUrls.local[0] + 'playables/';
const browser = await chromium.launch({channel:'chrome'});
const parent = createServer((_,response)=>{
    response.writeHead(200, {'Content-Type':'text/html'});
    response.end('<body style="margin:0;padding-top:121px"><iframe style="border:0;width:702px;height:1366px"></iframe>');
});
const sdk = 'https://www.youtube.com/game_api/v1';
const errors = [];
let cloud = JSON.stringify({classicMarker:73});
try {
    const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    page.on('request', req => {
        if(req.url()!==sdk && !req.url().startsWith(url)) errors.push(req.url());
    });
    let fail = false;
    await page.route(sdk, route => route.fulfill({contentType:'text/javascript',body:`
        const events = window.events = [];
        window.ytgame = {
            IN_PLAYABLES_ENV:true,
            game:{
                firstFrameReady(){events.push(document.querySelector('#loading')?.hidden===false?'frame':'early')},
                gameReady(){events.push(document.querySelector('#menu')?.hidden===false?'ready':'early')},
                async loadData(){
                    events.push('load');
                    if(${fail})throw Error('offline');
                    return new Promise(resolve=>window.release=()=>resolve(${JSON.stringify(cloud)}));
                },
                async saveData(raw){window.saved=JSON.parse(raw);events.push('save')}
            },
            system:{
                async getLanguage(){return 'es-419'},
                isAudioEnabled(){return !!window.enabled},
                onAudioEnabledChange(cb){window.volume=v=>{window.enabled=v;cb(v)}},
                onPause(cb){window.freezeGame=cb},onResume(cb){window.unfreezeGame=cb}
            },
            engagement:{async sendScore({value}){events.push('score:'+value)}},
            health:{logWarning(){events.push('warning')},logError(){events.push('error')}}
        };
        const Audio = window.AudioContext;
        window.AudioContext = class extends Audio { constructor(){super(); window.context=this;} };
    `}));
    const tap = cmd => page.tap('[data-cmd="'+cmd+'"]');
    const events = () => page.evaluate(()=>window.events);
    const open = async () => {
        await page.goto(url);
        await page.waitForFunction(()=>window.events?.includes('load'));
    };
    await open();
    assert.deepEqual(await events(), ['frame','load']);
    await page.evaluate(()=>{window.freezeGame(); window.release();});
    await page.waitForTimeout(150);
    assert.deepEqual(await events(), ['frame','load']);
    await page.evaluate(()=>window.unfreezeGame());
    await page.waitForSelector('#play');
    assert.deepEqual(await events(), ['frame','load','ready']);
    assert.equal(await page.evaluate(()=>innerWidth),390);
    assert.equal(await page.locator('#switch').count(),0);
    assert.equal(await page.locator('html').getAttribute('lang'),'es');
    await page.tap('#language');
    await page.tap('#languages [lang=en]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#play').isEnabled(),true);
    await page.tap('#settings');
    assert.equal(await page.locator('input[name=sound]').isVisible(),false);
    await page.locator('input[name=route]').check();
    await page.locator('input[name=musicVolume]').press('End');
    await page.locator('input[name=particles]').uncheck();
    await page.tap('#options button');
    await page.tap('#play');
    await tap('menu');
    await page.tap('#play');
    await tap('level0');
    await tap('resume');
    assert.equal(await page.evaluate(()=>!!window.context),false);
    await page.evaluate(()=>window.volume(true));
    await tap('pause');
    await tap('resume');
    await page.waitForFunction(()=>window.context?.state==='running');
    await page.evaluate(()=>window.volume(false));
    await page.waitForFunction(()=>window.context?.state==='suspended');
    await page.evaluate(()=>window.freezeGame());
    await page.setViewportSize({width:844,height:390});
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#shaft').getAttribute('data-turn'),'0');
    await page.evaluate(()=>window.unfreezeGame());
    await page.keyboard.press('ArrowLeft');
    await page.waitForSelector('#shaft[data-cell="3,3"]');
    await tap('pause');
    await tap('menu');
    await page.waitForSelector('#play');
    assert.equal((await events()).filter(x=>x==='ready').length,1);
    assert.equal((await events()).filter(x=>x==='load').length,1);
    const save = await page.evaluate(()=>window.saved);
    assert.equal(save.expeditionSettings.language,undefined);
    assert.equal(save.classicMarker,73);
    assert.equal(save.expeditionSettings.route,true);
    assert.equal(save.expeditionSettings.musicVolume,100);
    assert.equal(save.expeditionSettings.particles,false);
    const book = JSON.parse(save.expedition);
    assert.equal(book.s.at,51);
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    console.log('Readiness, menu round trip, settings, audio, pause, resize and save passed');
    // Simulate a previously banked run at the first milestone.
    book.s.money=4000;
    book.guide={seen:[],offered:1};
    cloud=JSON.stringify({...save,expedition:JSON.stringify(book)});
    await open();
    await page.evaluate(()=>window.release());
    await page.tap('#play');
    assert.equal(await page.locator('html').getAttribute('lang'),'es');
    await tap('settings');
    assert.equal(await page.locator('input[name=musicVolume]').inputValue(),'100');
    assert.equal(await page.locator('input[name=particles]').isChecked(),false);
    await page.tap('#options button');
    await tap('resume');
    await tap('leave');
    await tap('finish');
    await page.waitForFunction(()=>window.events.includes('score:1'));
    assert.equal(JSON.parse(await page.evaluate(()=>window.saved.expedition)).j.stars[0],1);
    await tap('menu');
    assert.equal((await events()).filter(x=>x.startsWith('score:')).length,1);
    console.log('Cloud restoration and committed star score passed');
    fail=true;
    await open();
    await page.tap('#play');
    await tap('level0');
    await tap('resume');
    await tap('pause');
    assert.ok(!(await events()).includes('save'));
    assert.ok((await events()).includes('warning'));
    assert.deepEqual(errors,[]);
    console.log('Failed load protected from overwrite. No unexpected requests or page errors.');

    // Reproduce a tall cross-origin iframe in a short desktop viewport.
    const host = await browser.newPage({viewport:{width:1500,height:950}});
    host.setDefaultTimeout(12000);
    host.on('requestfailed', req=>console.warn(req.url(),req.failure()));
    host.on('pageerror', err=>console.error(err.message));
    await host.route(sdk, route => route.fulfill({body:'window.ytgame={IN_PLAYABLES_ENV:false}'}));
    await new Promise(resolve=>parent.listen(0,'127.0.0.1',resolve));
    await host.goto('http://127.0.0.1:'+parent.address().port);
    await host.frames()[1].goto(url);
    const frame = host.frameLocator('iframe');
    const play = frame.locator('#play');
    await play.waitFor();
    const bounds = await play.boundingBox();
    assert.ok(bounds && bounds.y + bounds.height <= 950,'Play visible without scrolling the host');
    await host.mouse.click(bounds.x + bounds.width/2, bounds.y + bounds.height/2);
    await frame.locator('[data-cmd=level0]').waitFor({timeout:5000});
    assert.equal(await host.evaluate(()=>scrollY),0);
    console.log('First Play click opened the map in a clipped portrait frame');

} finally {
    parent.close();
    await browser.close();
    server?.httpServer.close();
}
