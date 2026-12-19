import steering from '../../src/i18n/steering.json' with {type:'json'};
import { test, expect } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';
import ui from '../../src/i18n/ui.json' with {type:'json'};
import names from '../../src/i18n/names.json' with {type:'json'};
import prompts from '../../src/i18n/prompts.json' with {type:'json'};

test('language picker, mobile text fit, mine entry and painted bank sign',async({page})=>{
    test.setTimeout(240000);
    await stubPlayablesSdk(page);
    await page.addInitScript(()=>{
        localStorage.removeItem('shiny-expedition-v1');
        const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText;
        proto.fillText=function(text,...args){
            if(text.length>=2) document.documentElement.dataset.sign=text;
            draw.call(this,text,...args);
        };
    });
    const check=async (code:string)=>{
        const overflow=await page.locator('button:not(.chest):visible, #options label:visible, #mode:visible, #lockHint:visible, .region-sign:visible, .mine-name:visible, #news:visible, #lesson:visible, #card p:visible, #card h2:visible').evaluateAll(nodes=>
            nodes.filter(n=>n.scrollWidth>n.clientWidth+2 || n.scrollHeight>n.clientHeight+2).map(n=>n.textContent));
        // Chest captions are deliberately positioned below the 3D pin.
        for(const pin of await page.locator('.chest span:first-child:visible').all()){
            const r=await pin.boundingBox();
            if(r) expect.soft(r.x>=0 && r.x+r.width<=Number(page.viewportSize()?.width),code).toBe(true);
        }
        expect.soft(overflow,code).toEqual([]);
    };
    // Exercise every translated name in the real map layout without changing unlocks.
    const checkNames=async(code:keyof typeof names)=>{
        const overflow=await page.evaluate(labels=>{
            const problems:string[]=[];
            const probe=(selector:string,values:string[])=>{
                const node=document.querySelector<HTMLElement>(selector);
                if(!node) throw Error(selector);
                const original=node.textContent;
                for(const text of values){
                    node.textContent=text;
                    const rect=node.getBoundingClientRect();
                    const panel=node.closest('.region-sign,.atlas-detail')?.getBoundingClientRect();
                    if(!panel || rect.left<panel.left || rect.right>panel.right || rect.bottom>panel.bottom || rect.top<panel.top ||
                        node.scrollWidth>node.clientWidth+2 || panel.bottom>innerHeight+1) problems.push(text);
                }
                node.textContent=original;
            };
            probe('.region-sign>div',labels.slice(0,6));
            probe('.mine-name',labels.slice(6));
            return problems;
        },names[code]);
        expect.soft(overflow,code).toEqual([]);
    };
    const portrait={width:360,height:740}, landscape={width:740,height:360};
    for(const code of Object.keys(ui) as (keyof typeof ui)[]){
        await page.setViewportSize(portrait);
        await page.goto('/');
        await page.tap('#language');
        await expect(page.locator('#languages [lang]')).toHaveCount(13);
        await check(code);
        await page.tap('#languages [lang="'+code+'"]');
        await expect(page.locator('#play')).toHaveText(ui[code][1] ?? '');
        await page.tap('#settings');
        await check(code);
        await page.tap('#options form button:first-child');
        await page.tap('#play');
        await expect(page.locator('.mine-name')).toHaveText(names[code][6] ?? '');
        await check(code);
        await checkNames(code);
        await page.setViewportSize(landscape);
        await checkNames(code);
        await check(code);
        await page.tap('[data-cmd=level0]');
        await check(code);
        await page.tap('[data-cmd=resume]');
        await expect(page.locator('#lesson')).toContainText(prompts[code][0] ?? '');
        await expect(page.locator('html')).toHaveAttribute('data-sign',ui[code][22] ?? '');
        await expect(page.locator('#lockToggle')).toHaveAccessibleName(steering[code][0] ?? '');
        await page.tap('#lockToggle');
        await expect(page.locator('#lockHint')).toHaveText(steering[code][6] ?? '');
        await check(code);
        await page.tap('#lockToggle');
        await check(code);
        await page.setViewportSize(portrait);
        await check(code);
        await page.tap('#lockToggle');
        await check(code);
        await page.tap('#lockToggle');
        await page.tap('[data-cmd=tools]');
        await check(code);
        await page.tap('[data-cmd=resume]');
        await page.tap('[data-cmd=pause]');
        await page.tap('[data-cmd=guide]');
        await check(code);
        await page.locator('[data-cmd=back]').first().tap();
        await page.tap('[data-cmd=settings]');
        await page.tap('#chooseLanguage');
        await page.tap('#languages [lang=en]');
        await expect(page.locator('#prefs-title')).toHaveText('Settings');
    }
});
