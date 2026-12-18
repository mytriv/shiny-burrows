import {test, expect, type Page} from '@playwright/test';
import type {Book} from '../../src/platform/expeditionSave';
import {stubPlayablesSdk} from './playables-sdk-route';

const tap=(page:Page,id:string)=>page.tap('[data-cmd='+id+']');
const read=(page:Page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('shiny-expedition-v1')??'{}') as Book);
test.beforeEach(async({page})=>{
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:844});
});
async function load(page:Page,bank:boolean) {
    await page.goto('/?expedition');
    await tap(page,'level0');
    await tap(page,'resume');
    await tap(page,'pause');
    await tap(page,'menu');
    await page.waitForSelector('#play');
    await page.evaluate(bank=>{
        const key='shiny-expedition-v1';
        const book=JSON.parse(localStorage.getItem(key)??'{}') as Book;
        const s=book.s;
        if(!s) throw Error('Missing run');
        s.at=s.target=s.from=bank?54:148;
        if(bank) {
            s.money=4000;
            s.energy=50;
            book.guide={seen:[],offered:1};
        } else {
            for(let p=148;p>=52;p-=16){
                s.base[p]=4;s.front[p]=-1;s.fog[p]=2;s.rung[p]=1;
            }
            s.energy=1;
            s.front[149]=30;
        }
        localStorage.setItem(key,JSON.stringify(book));
    },bank);
    await page.tap('#play');
    await tap(page,'resume');
}
test('cancel and confirm a purchase that costs the current star',async({page})=>{
    await load(page,true);
    await tap(page,'shop');
    await tap(page,'buy7');
    await expect(page.locator('#card')).toContainText('3,800 gold and 0 stars');
    await tap(page,'cancel');
    expect((await read(page)).s?.money).toBe(4000);
    await tap(page,'buy7');
    await tap(page,'confirm');
    const s=(await read(page)).s;
    expect(s?.money).toBe(3800);
    expect(s?.stock[7]).toBe(1);
    expect(s?.energy).toBe(90);
});
test('warn about a tight return even with guidance off and persist the route toggle',async({page})=>{
    await load(page,false);
    await expect(page.locator('#news')).toContainText('May run out');
    await tap(page,'pause');
    await expect(page.locator('[data-cmd=route]')).toContainText('Off');
    await tap(page,'route');
    await tap(page,'resume');
    await expect(page.locator('#news')).toContainText('May run out');
    await tap(page,'map');
    await expect(page.locator('#rush')).toHaveClass(/map-open/);
    await tap(page,'map');
    await page.reload();
    await expect(page.locator('[data-cmd=route]')).toContainText('On');
});
test('stop a dig by touch, Space or releasing a sustained press, then finish a tap',async({page})=>{
    await page.clock.install({time:new Date('2026-10-24T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-10-24T00:00:01Z'));
    await page.goto('/?expedition');
    await page.clock.runFor(250);
    const press=async(id:string)=>page.locator('[data-cmd='+id+']').dispatchEvent('click');
    await press('level0');
    await press('resume');
    // Move along the ground to the first diggable column.
    for(const key of ['a','a','s','s','s','s']){
        await page.keyboard.press(key);
        await page.clock.runFor(600);
    }
    await press('pause');
    const before=(await read(page)).s;
    await press('resume');
    for(const method of ['touch','keyboard','release']){
        if(method==='release') await page.keyboard.down('d');
        else await page.keyboard.press('d');
        await page.clock.runFor(400);
        await expect(page.locator('[data-cmd=stop]')).toBeVisible();
        if(method==='touch') await page.locator('[data-cmd=stop]').tap({force:true});
        if(method==='keyboard') await page.keyboard.press('Space');
        if(method==='release') await page.keyboard.up('d');
        await page.clock.runFor(1200);
        const after=(await read(page)).s;
        expect(after?.turn).toBe(before?.turn);
        expect(after?.energy).toBe(before?.energy);
        expect(after?.front).toEqual(before?.front);
        expect(after?.base).toEqual(before?.base);
        expect(after?.action).toBe('idle');
    }
    await page.keyboard.press('d');
    await page.clock.runFor(400);
    await page.keyboard.press('w');
    await page.clock.runFor(1300);
    await expect(page.locator('#shaft')).toHaveAttribute('data-cell','2,6');
    await page.keyboard.press('s');
    await page.clock.runFor(650);
    await page.keyboard.press('d');
    await page.clock.runFor(1200);
    await expect(page.locator('#shaft')).toHaveAttribute('data-turn',String(Number(before?.turn)+3));
});
