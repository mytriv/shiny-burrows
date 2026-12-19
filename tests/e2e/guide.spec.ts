import { test, expect } from '@playwright/test';
import type { Book } from '../../src/platform/expeditionSave';
import { stubPlayablesSdk } from './playables-sdk-route';

test.beforeEach(async ({page}) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:802});
});

for (const scenario of ['sealed','uncertain','exhausted']) test('mine recovery • ' + scenario, async ({page})=>{
    await page.goto('/?expedition');
    await page.locator('[data-cmd=level0]').tap();
    await page.locator('[data-cmd=resume]').tap();
    await page.locator('[data-cmd=pause]').tap();
    await page.locator('[data-cmd=menu]').tap();
    await page.waitForSelector('#play');
    await page.evaluate(scenario=>{
        const key = 'shiny-expedition-v1';
        const book = JSON.parse(localStorage.getItem(key) ?? '{}') as Book;
        const {s,j} = book;
        if (!s) throw Error('Missing run');
        const width = 16;
        s.at = s.target = s.from = width*6 + 4;
        s.base[s.at] = 9;
        s.front[s.at] = -1;
        for (const d of [-1,1,-width,width]) s.front[s.at+d] = 44;
        if (scenario === 'uncertain') s.actors.push({at:s.at+3,kind:0});
        if (scenario === 'sealed') s.money = 4000;
        if (scenario === 'exhausted') {
            s.energy = 1;
            s.steps = 4;
            s.at = s.target = s.from = width*3+4;
        }
        j.best[0] = 6000;
        j.stars[0] = 1;
        localStorage.setItem(key,JSON.stringify(book));
    },scenario);
    await page.locator('#play').tap();
    if (scenario !== 'sealed') await page.locator('[data-cmd=resume]').tap();
    if (scenario === 'exhausted') await page.keyboard.press('ArrowLeft');
    if (scenario !== 'uncertain') {
        await expect(page.locator('#card')).toContainText('Game over');
        await expect(page.locator('#card')).toContainText(scenario === 'sealed' ? 'sealed' : 'Out of stamina');
        await page.keyboard.press('Escape');
        await expect(page.locator('[data-cmd=resume]')).toHaveCount(0);
        await page.reload();
        await expect(page.locator('#card')).toContainText('Game over');
        await page.locator('[data-cmd=restart]').tap();
        await page.locator('[data-cmd=resume]').tap();
        await expect(page.locator('#shaft')).toHaveAttribute('data-cell','4,3');
    } else {
        await expect(page.locator('#card')).toContainText('fresh tunnel');
        await page.locator('[data-cmd=resume]').tap();
        await expect(page.locator('#shaft')).toHaveAttribute('data-cell','4,6');
        await page.waitForTimeout(500);
        await expect(page.locator('#shade')).toBeHidden();
    }
    const save = await page.evaluate(()=>JSON.parse(localStorage.getItem('shiny-expedition-v1') ?? '{}'));
    expect(save.j.best[0]).toBe(6000);
});

test('first encounter tips can be dismissed and reviewed without replaying on retry', async ({page})=>{
    const tap = (id:string) => page.locator('[data-cmd='+id+']').tap();
    await page.goto('/?expedition');
    await tap('level1');
    await tap('depart');
    await expect(page.locator('#card')).toContainText('Support');
    await tap('resume');
    await tap('dismiss');
    await tap('pause');
    await tap('guide');
    await expect(page.locator('#card')).toContainText('Slippery ice');
    await page.locator('[data-cmd=back]').first().tap();
    await tap('restart');
    await expect(page.locator('#card')).not.toContainText('Protect the tunnel');
});


test('settings persist and the HUD icons fit inside their counters', async ({page})=>{
    await page.goto('/');
    await page.getByLabel('Settings', {exact:true}).first().tap();
    for (const name of ['tips','fps','sound','motion']) await page.locator('input[name='+name+']').uncheck();
    await page.getByText('Done',{exact:true}).tap();
    await page.reload();
    await page.locator('#settings').tap();
    for (const name of ['tips','fps','sound','motion']) await expect(page.locator('input[name='+name+']')).not.toBeChecked();
    await page.getByText('Done',{exact:true}).tap();
    await page.tap('#play');
    await page.tap('[data-cmd=level0]');
    await page.tap('[data-cmd=resume]');
    await expect(page.locator('#fps')).toBeHidden();
    await expect(page.locator('#coach')).toBeHidden();
    for (const [width,height] of [[320,600],[390,802],[844,390]] as const) {
        await page.setViewportSize({width,height});
        await expect(page.locator('.stat svg')).toHaveCount(4);
        expect(await page.locator('.stat svg').evaluateAll(nodes=>nodes.every(svg=>{
            const bounds=svg.parentElement?.getBoundingClientRect(), box=svg.getBoundingClientRect();
            return bounds && box.left>=bounds.left && box.top>=bounds.top && box.right<=bounds.right && box.bottom<=bounds.bottom;
        }))).toBe(true);
    }
});

test('each higher star prompts again and leaving waits for the surface', async ({page})=>{
    const tap = (id:string) => page.locator('[data-cmd='+id+']').tap();
    await page.goto('/?expedition');
    await tap('level0');
    await tap('resume');
    for (const [index,money] of [4000,11000,17000].entries()) {
        await tap('pause');
        await tap('menu');
        await page.waitForSelector('#play');
        await page.evaluate(({money,index})=>{
            const key='shiny-expedition-v1';
            const book=JSON.parse(localStorage.getItem(key) ?? '{}') as Book;
            const s=book.s;
            if (!s) throw Error('Missing run');
            s.money=money;
            if(index===1) s.at=s.from=s.target=66;
            localStorage.setItem(key,JSON.stringify(book));
        },{money,index});
        await page.tap('#play');
        await tap('resume');
        await expect(page.locator('.won')).toHaveText('★'.repeat(index+1));
        if(index===1){
            await expect(page.locator('[data-cmd=next]')).toHaveCount(0);
            await tap('remind');
            await expect(page.locator('[data-cmd=leave]')).toBeDisabled();
            await page.keyboard.press('ArrowUp');
            await expect(page.locator('.won')).toHaveText('★★');
        }
        await expect(page.locator('[data-cmd=next]')).toBeEnabled();
        await tap('resume');
        await expect(page.locator('[data-cmd=leave]')).toBeEnabled();
    }
    await tap('leave');
    await tap('finish');
    await expect(page.locator('#card')).toContainText('Mine cleared');
});

test('mobile pause mixer remembers independent audio and particle choices',async ({page})=>{
    await page.addInitScript(()=>{
        const original = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function(){
            const osc = original.call(this);
            document.documentElement.dataset.voices = String(Number(document.documentElement.dataset.voices ?? 0)+1);
            return osc;
        };
    });
    await page.goto('/?expedition');
    await page.tap('[data-cmd=level0]');
    await page.tap('[data-cmd=resume]');
    await page.tap('[data-cmd=pause]');
    await page.tap('[data-cmd=settings]');
    const music = page.locator('input[name=music]');
    const volume = page.locator('input[name=musicVolume]');
    await volume.press('End');
    await page.locator('input[name=particles]').uncheck();
    await page.locator('input[name=sound]').uncheck();
    const voices = ()=>page.evaluate(()=>Number(document.documentElement.dataset.voices));
    const start = await voices();
    await expect.poll(voices).toBeGreaterThan(start);
    await music.uncheck();
    const quiet = await voices();
    await page.waitForTimeout(900);
    expect(await voices()).toBe(quiet);
    await page.tap('#options button');
    await page.tap('[data-cmd=resume]');
    await page.reload();
    await page.tap('[data-cmd=settings]');
    await expect(music).not.toBeChecked();
    await expect(volume).toHaveValue('100');
    await expect(page.locator('input[name=particles]')).not.toBeChecked();
    await expect(page.locator('input[name=effectsVolume]')).toHaveValue('75');
});
