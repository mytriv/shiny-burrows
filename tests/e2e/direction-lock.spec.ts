import { test, expect, type Page } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';

async function start(page:Page){
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:360,height:740});
    await page.goto('/?expedition');
    await page.tap('[data-cmd=level0]');
    await page.tap('[data-cmd=resume]');
    const cdp=await page.context().newCDPSession(page);
    const touch=(type:'touchStart'|'touchMove'|'touchEnd'|'touchCancel',x=180,y=340)=>
        cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});
    return {touch,button:page.locator('#lockToggle'),shaft:page.locator('#shaft')};
}

test('a long swipe continues down a ladder, digs and steps through until tapped',async({page})=>{
    const {touch,button,shaft}=await start(page);
    for(const x of [3,2]){
        await page.keyboard.press('ArrowLeft');
        await expect(shaft).toHaveAttribute('data-cell',x+',3');
    }
    await touch('touchStart');
    await touch('touchMove',180,455);
    await expect(page.locator('#stick.armed')).toBeVisible();
    await touch('touchEnd');
    await expect(button).toHaveAccessibleName('Stop automatic digging · Down');
    await expect(page.locator('[data-cmd=stop]')).toBeVisible({timeout:10000});
    await expect(shaft).toHaveAttribute('data-cell','2,9',{timeout:5000});
    await expect(page.locator('[data-cmd=stop]')).toBeVisible();
    const turn=await shaft.getAttribute('data-turn');
    await page.touchscreen.tap(155,350);
    await expect(page.locator('[data-cmd=stop]')).toBeHidden();
    await expect(button).toHaveAccessibleName('Direction lock');
    await page.waitForTimeout(1950);
    expect(await shaft.getAttribute('data-turn')).toBe(turn);
    await expect(shaft).toHaveAttribute('data-cell','2,9');
});

test('release threshold, cancellation, redirection and pause',async({page})=>{
    const {touch,button,shaft}=await start(page);
    await touch('touchStart');
    await touch('touchMove',285);
    await touch('touchMove',232);
    await touch('touchEnd');
    await expect(button).toHaveAccessibleName('Direction lock');
    await expect(shaft).toHaveAttribute('data-cell','5,3');
    await touch('touchStart');
    await touch('touchMove',290);
    await touch('touchCancel');
    await expect(button).toHaveAccessibleName('Direction lock');
    await touch('touchStart');
    await touch('touchMove',290);
    await touch('touchEnd');
    await expect(button).toHaveAccessibleName('Stop automatic digging · Right');
    await touch('touchStart');
    await touch('touchMove',60);
    await touch('touchEnd');
    await expect(button).toHaveAccessibleName('Direction lock');
    await page.waitForTimeout(1300);
    const cell=await shaft.getAttribute('data-cell');
    await page.waitForTimeout(700);
    expect(await shaft.getAttribute('data-cell')).toEqual(cell);
    await button.tap();
    await page.tap('[data-steer=right]');
    await page.tap('[data-cmd=pause]');
    await page.tap('[data-cmd=resume]');
    await expect(button).toHaveAccessibleName('Direction lock');
});

test('tap-only and keyboard alternatives fit phone viewports and release on a blocked step',async({page})=>{
    const {button}=await start(page);
    for(const [width,height] of [[320,568],[740,360]] as const){
        await page.setViewportSize({width,height});
        await button.tap();
        await expect(button).toHaveAttribute('aria-expanded','true');
        for(const target of await page.locator('#drive button').all()){
            const rect=await target.boundingBox();
            expect(rect && rect.width>=44 && rect.height>=44 && rect.x>=0 && rect.x+rect.width<=width && rect.y+rect.height<=height).toBe(true);
            await expect(target).toHaveAccessibleName(/.+/);
        }
        await page.getByRole('button',{name:'Up',exact:true}).tap();
        await expect(button).toHaveAccessibleName('Direction lock');
        await button.press('Enter');
        await page.locator('[data-steer=right]').press('Enter');
        await expect(button).toHaveAccessibleName('Stop automatic digging · Right');
        await page.keyboard.press('Space');
        await expect(button).toHaveAccessibleName('Direction lock');
    }
});
