import { test, expect } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';
import type { Book } from '../../src/platform/expeditionSave';
test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubPlayablesSdk(page);
});
test('both renderers produce identical saves from the same clock and inputs', async ({ page }) => {
    test.setTimeout(60000);
    await page.clock.install({ time: new Date('2026-10-24T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-10-24T00:00:01Z'));
    const snapshot = () => page.evaluate(() => JSON.parse(localStorage.getItem('shiny-expedition-v1') ?? 'null') as Book);
    const press = async (id: string) => page.locator('[data-cmd="' + id + '"]').dispatchEvent('click');
    async function run(url: string) {
        await page.goto(url);
        await page.clock.runFor(250);
        await press('level0');
        await press('resume');
        for (const key of ['a', 'a', 's', 's', 's', 's', 'd']) {
            await page.keyboard.press(key);
            await page.clock.runFor(600);
        }
        await page.keyboard.press('Escape');
        const b = await snapshot();
        expect(b.s?.action).toBe('dig');
        expect(b.s?.left).toBeGreaterThan(0);
        return b;
    }
    const original = await run('/?expedition');
    // Let the first run's pagehide save finish before starting a fresh run.
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('shiny-expedition-v1'));
    const modelled = await run('/?expedition=3d');
    expect(modelled).toEqual(original);
    await page.goto('/?expedition');
    await page.clock.runFor(250);
    await press('resume');
    expect(await snapshot()).toEqual(modelled);
    await page.clock.runFor(400);
    await page.keyboard.press('Escape');
    expect((await snapshot()).s?.action).toBe('idle');
});
test('a queued A or D tap is consumed once, even when Shift changes before release',async({page})=>{
    await page.clock.install({time:new Date('2026-10-24T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-10-24T00:00:01Z'));
    await page.goto('/?expedition=3d');
    await page.clock.runFor(250);
    for (const id of ['level0','resume']) await page.locator('[data-cmd="'+id+'"]').dispatchEvent('click');
    for(const [key,x] of [['a',2],['d',4]] as const) {
        await page.keyboard.press(key);
        await page.clock.runFor(180);
        await page.keyboard.press(key);
        await page.clock.runFor(1800);
        await expect(page.locator('#shaft')).toHaveAttribute('data-cell',x+',3');
    }
    await page.keyboard.down('Shift');
    await page.keyboard.down('d');
    await page.clock.runFor(100);
    await page.keyboard.up('Shift');
    await page.keyboard.up('d');
    await page.clock.runFor(1600);
    await expect(page.locator('#shaft')).toHaveAttribute('data-cell','5,3');
    await expect(page.locator('#shaft')).toHaveAttribute('data-turn','5');
});

test('touch tap, swipe, hold, release and cancellation work without legacy art',async({page,context})=>{
    const images:string[]=[];
    page.on('request',r=>{if(r.url().includes('/art/'))images.push(r.url())});
    await page.goto('/?expedition=3d');
    for (const id of ['level0','resume']) await page.locator('[data-cmd="'+id+'"]').tap();
    const shaft=page.locator('#shaft');
    await expect(shaft).toHaveAttribute('data-cell','4,3');
    await expect(page.locator('[data-cmd=left]')).toHaveCount(0);
    const rect=await shaft.boundingBox();
    if(!rect)throw Error('Missing mine');
    await page.touchscreen.tap(rect.x+rect.width/3,rect.y+rect.width*3.5/6);
    await expect(shaft).toHaveAttribute('data-cell','3,3');
    const cdp=await context.newCDPSession(page);
    const touch=(type:'touchStart'|'touchEnd'|'touchMove'|'touchCancel',x=180,y=450)=>
        cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});
    await touch('touchStart');
    await touch('touchMove',120);
    await touch('touchEnd');
    await expect(shaft).toHaveAttribute('data-cell','2,3');
    await touch('touchStart');
    await touch('touchMove',180,505);
    await expect(page.locator('#stick')).toBeVisible();
    await expect(shaft).toHaveAttribute('data-cell','2,4');
    await touch('touchCancel');
    await expect(page.locator('#stick')).toBeHidden();
    await page.waitForTimeout(1400);
    await expect(shaft).toHaveAttribute('data-cell','2,5');
    await page.locator('[data-cmd=map]').tap();
    await page.locator('#shaft canvas').tap();
    await expect(shaft).toHaveAttribute('data-cell','2,5');
    expect(images).toEqual([]);
});
test('3D host readiness, pause, resize, map and cloud save', async ({ page }) => {
    await page.addInitScript(() => {
        const calls: string[] = [];
        Object.assign(window, { calls, ytgame: {
                IN_PLAYABLES_ENV: true,
                game: {
                    firstFrameReady() { calls.push('frame'); },
                    gameReady() { calls.push(document.querySelector('[data-cmd=level0]') ? 'ready' : 'early'); },
                    async loadData() { calls.push('load'); return JSON.stringify({ classic: 17 }); },
                    async saveData(raw: string) { Object.assign(window, { lastSave: JSON.parse(raw) }); }
                },
                system: {
                    isAudioEnabled() { return false; },
                    onAudioEnabledChange() { },
                    onPause(fn: () => void) { window.addEventListener('host-pause', fn); },
                    onResume(fn: () => void) { window.addEventListener('host-resume', fn); }
                }
            } });
    });
    await page.goto('/?expedition=3d');
    const press = async (id: string) => page.locator('[data-cmd="' + id + '"]').tap();
    await press('level0');
    await press('resume');
    expect(await page.evaluate(() => Reflect.get(window, 'calls'))).toEqual(['frame', 'load', 'ready']);
    const shaft = page.locator('#shaft');
    await page.keyboard.press('ArrowLeft');
    await page.evaluate(() => window.dispatchEvent(new Event('host-pause')));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(800);
    await expect(shaft).toHaveAttribute('data-turn', '0');
    await page.evaluate(() => window.dispatchEvent(new Event('host-resume')));
    await expect(shaft).toHaveAttribute('data-cell', '3,3');
    await press('map');
    await expect(page.locator('#news')).toContainText('Tap to return');
    await page.locator('#shaft canvas').tap();
    await press('pause');
    const saved = await page.evaluate(() => Reflect.get(window, 'lastSave'));
    expect(saved.classic).toBe(17);
    expect(JSON.parse(saved.expedition).s.at).toBe(51);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
test('FPS counts rendered frames and can be toggled from both menus', async ({page}) => {
    await page.goto('/?expedition=3d');
    const tap = (cmd:string) => page.locator('[data-cmd="'+cmd+'"]').tap();
    await tap('fps');
    await tap('level0');
    await tap('resume');
    await expect(page.locator('#fps')).toBeHidden();
    await tap('pause');
    await tap('fps');
    await tap('resume');
    await expect(page.locator('#fps')).toBeVisible();
    await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/);
});
test('60 FPS test reports active gameplay only and keeps normal settings', async ({page}) => {
    await page.goto('/?expedition=3d&fps=60');
    const tap = (cmd:string) => page.locator('[data-cmd="'+cmd+'"]').tap();
    await expect(page.locator('#frame-report')).toContainText('60 FPS test');
    await tap('level0');
    await tap('resume');
    await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/);
    await tap('pause');
    const report = page.locator('#frame-report');
    await expect(report).toContainText('FPS average');
    const text = await report.innerText();
    await tap('fps');
    expect(await report.innerText()).toBe(text);
    await page.goto('/?expedition=3d');
    await expect(page.locator('[data-cmd=fps]')).toHaveText('FPS: On');
    await expect(report).toHaveCount(0);
});
