import { test, expect } from '@playwright/test';
import type { Book } from '../../src/platform/expeditionSave';
import { stubPlayablesSdk } from './playables-sdk-route';

test.beforeEach(async ({page}) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:802});
});

for (const restart of [true,false]) test('trapped player can ' + (restart?'restart':'keep exploring'), async ({page})=>{
    await page.goto('/?expedition');
    await page.locator('[data-cmd=level0]').tap();
    await page.locator('[data-cmd=resume]').tap();
    await page.locator('[data-cmd=pause]').tap();
    await page.locator('[data-cmd=menu]').tap();
    await page.waitForSelector('#play');
    await page.evaluate(()=>{
        const key = 'shiny-expedition-v1';
        const book = JSON.parse(localStorage.getItem(key) ?? '{}') as Book;
        const {s,j} = book;
        if (!s) throw Error('Missing run');
        const width = 16;
        s.at = s.target = s.from = width*6 + 4;
        s.base[s.at] = 9;
        s.front[s.at] = -1;
        for (const d of [-1,1,-width,width]) s.front[s.at+d] = 44;
        j.best[0] = 6000;
        j.stars[0] = 1;
        localStorage.setItem(key,JSON.stringify(book));
    });
    await page.locator('#play').tap();
    await page.locator('[data-cmd=resume]').tap();
    await expect(page.locator('#card')).toContainText('fresh tunnel');
    if (restart) {
        await page.locator('[data-cmd=restart]').tap();
        await page.locator('[data-cmd=resume]').tap();
        await expect(page.locator('#shaft')).toHaveAttribute('data-cell','4,3');
    } else {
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
