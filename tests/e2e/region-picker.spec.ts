import { test, expect } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';

test('six regions expose the campaign once and retain locks and preferences', async ({page}) => {
    test.setTimeout(90000);
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:844});
    await page.goto('/?expedition');
    const ids: number[] = [];
    const fps = page.locator('[data-cmd=fps]');
    await fps.tap();
    const setting = await fps.getAttribute('aria-pressed');
    for(let i=0;i<6;i++){
        await expect(page.locator('.region-sign')).toContainText('REGION '+(i+1)+' / 6');
        expect(await fps.getAttribute('aria-pressed')).toBe(setting);
        const pins = page.locator('.mine-pin');
        await expect(pins).toHaveCount(i===5?1:6);
        for(const pin of await pins.all()){
            const id = Number((await pin.getAttribute('data-cmd'))?.slice(5));
            ids.push(id);
            expect(await pin.isEnabled()).toBe([0,1,2,28,29].includes(id));
        }
        if(i===5)await expect(page.locator('[data-cmd=depart]')).toBeDisabled();
        await page.locator('[data-cmd=next]').tap();
    }
    expect(ids.sort((a,b)=>a-b)).toEqual([...Array.from({length:30},(_,i)=>i),39]);
    await expect(page.locator('.region-sign')).toContainText('American River');
});

test('swiping, rotating and tapping keep map targets accessible', async ({page}) => {
    test.setTimeout(90000);
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:844});
    await page.goto('/?expedition');
    await expect(page.locator('.region-sign')).toBeVisible();
    const cdp=await page.context().newCDPSession(page);
    for(const [type,x] of [['touchStart',320],['touchMove',170],['touchMove',70],['touchEnd',70]] as const){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:430,id:1}]});
    }
    await expect(page.locator('.region-sign')).toContainText('REGION 2');
    await page.locator('[data-cmd=prev]').tap();
    await expect(page.locator('.region-sign')).toContainText('REGION 1');
    await page.locator('[data-cmd=level1]').tap();
    for(const [width,height] of [[320,568],[568,320],[844,390],[900,900],[320,1024],[1024,320],[390,844]] as const){
        await page.setViewportSize({width,height});
        await expect.poll(()=>page.locator('.mine-pin').evaluateAll(nodes=>{
            const boxes=nodes.map(el=>el.getBoundingClientRect());
            const panels=Array.from(document.querySelectorAll('.atlas-detail,.atlas-top'),el=>el.getBoundingClientRect());
            return boxes.every((b,i)=>b.width>=44 && b.height>=44 && b.left>=0 && b.top>=0 &&
                b.right<=innerWidth && b.bottom<=innerHeight &&
                [...panels,...boxes.slice(i+1)].every(r=>b.right<=r.left||b.left>=r.right||b.bottom<=r.top||b.top>=r.bottom));
        }),{message:width+' x '+height}).toBe(true);
        await expect(page.locator('[data-cmd=level1]')).toHaveAttribute('aria-pressed','true');
    }
    await page.setViewportSize({width:360,height:320});
    await page.locator('[data-cmd=depart]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-cmd=depart]')).toBeInViewport({ratio:1});
    await page.locator('[data-cmd=depart]').tap();
    await expect(page.locator('[data-cmd=resume]')).toBeVisible();
});
