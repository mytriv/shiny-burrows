import { test, expect } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';
for (const mode of ['expedition', 'expedition=3d']) test(mode + ' digs the right seam, banks six chunks and replays', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/?' + mode);
    const press = async (id: string) => page.locator('[data-cmd="' + id + '"]').tap();
    await press('level0');
    await press('resume');
    const shaft = page.locator('#shaft');
    let turn = 0;
    const move = async (key: string, n: number) => {
        for (let i = 0; i < n; i++) {
            await page.keyboard.press(key);
            await expect(shaft).toHaveAttribute('data-turn', String(++turn));
        }
    };
    await expect(page.locator('#lesson')).toContainText('ladder');
    await move('ArrowRight', 8);
    await expect(page.locator('#lesson')).toContainText('7 m');
    await move('ArrowDown', 12);
    await expect(shaft).toHaveAttribute('data-cell', '12,10');
    await move('ArrowRight', 8);
    await expect(page.locator('#meters')).toContainText('Pack 6/15');
    await move('ArrowLeft', 1);
    await move('ArrowUp', 7);
    await move('ArrowLeft', 2);
    await expect(page.locator('#meters')).toContainText('6000');
    await expect(page.locator('#meters')).toContainText('Pack 0/15');
    await expect(page.locator('[data-cmd=next]')).toContainText('Explosives');
    if (mode === 'expedition=3d') {
        await page.reload();
        await press('next');
        await expect(page.locator('#card h2')).toContainText('Explosives');
        await expect(page.locator('#card')).toContainText('Support');
        return;
    }
    await press('resume');
    await expect(page.locator('#shade')).toBeHidden();
    await press('pause');
    await press('finish');
    await expect(page.locator('#card')).toContainText('Mine cleared');
    await press('levels');
    await page.reload();
    await expect(page.locator('[data-cmd=level0]')).toContainText('6000');
    await press('level0');
    await press('resume');
    await expect(shaft).toHaveAttribute('data-cell', '4,3');
    await expect(page.locator('#meters')).not.toContainText('6000');
});
test('host save merges the active expedition with existing Classic progress', async ({ page }) => {
    await page.addInitScript(() => {
        const host = window as Window & {
            writes?: string[];
        };
        const writes: string[] = host.writes = [];
        Object.assign(window, {
            ytgame: {
                IN_PLAYABLES_ENV: true,
                game: {
                    firstFrameReady() { },
                    gameReady() { },
                    async loadData() {
                        return JSON.stringify({ classicMarker: 73 });
                    },
                    async saveData(data: string) { writes.push(data); }
                },
                system: { isAudioEnabled() { return false; }, onAudioEnabledChange() { }, onPause() { }, onResume() { } }
            }
        });
    });
    await page.goto('/?expedition');
    await page.locator('[data-cmd=level0]').tap();
    const latest = () => page.evaluate(() => (window as Window & {
        writes?: string[];
    }).writes?.at(-1));
    await expect.poll(latest).toContain('expedition');
    const data = JSON.parse(await latest() ?? '{}');
    expect(data.classicMarker).toBe(73);
    expect(JSON.parse(data.expedition).s.at).toBe(52);
});
test.beforeEach(async ({ page }) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({ width: 390, height: 844 });
});
test('mode menu opens Expedition, touch and keyboard position survive reload', async ({ page }) => {
    const cmd = (name: string) => page.locator('[data-cmd="' + name + '"]');
    const cell = (pos: string) => expect(page.locator('#shaft')).toHaveAttribute('data-cell', pos);
    await page.goto('/?classic');
    await page.locator('#play').tap();
    await expect(page.locator('[data-cmd^=level]')).toHaveCount(6);
    await expect(cmd('level3')).toBeDisabled();
    await cmd('level0').tap();
    await cmd('resume').tap();
    await cell('4,3');
    await page.touchscreen.tap(130, 228);
    await cell('3,3');
    await page.keyboard.press('ArrowLeft');
    await cell('2,3');
    await page.touchscreen.tap(162, 293);
    await cell('2,4');
    await cmd('map').tap();
    await expect(page.locator('#news')).toHaveText('Tap to return');
    await page.locator('#shaft canvas[data-view]').tap();
    await cmd('pause').tap();
    await page.reload();
    await cmd('resume').tap();
    await cell('2,4');
    await expect(cmd('leave')).toBeDisabled();
    await cmd('pause').tap();
    await expect(cmd('finish')).toBeDisabled();
    await cmd('resume').tap();
    await page.keyboard.press('ArrowUp');
    await cell('2,3');
    await cmd('leave').tap();
    await cmd('finish').tap();
    await cmd('levels').tap();
    await expect(cmd('level3')).toBeDisabled();
    await cmd('menu').click();
    await expect(page.locator('#play')).toBeVisible();
});
test('shop requires bank, checks funds and a fresh attempt restores kits', async ({ page }) => {
    await page.goto('/?expedition');
    const press = async (id: string) => page.locator('[data-cmd="' + id + '"]').tap();
    await press('level0');
    await press('resume');
    await press('shop');
    await expect(page.locator('#news')).toContainText('surface bank');
    for (const x of [5, 6]) {
        await page.keyboard.press('ArrowRight');
        await expect(page.locator('#shaft')).toHaveAttribute('data-cell', x + ',3');
    }
    await press('shop');
    await expect(page.locator('[data-cmd=buy7]')).toBeDisabled();
    await press('resume');
    await press('pause');
    await press('finish');
    await press('levels');
    await press('level1');
    await press('depart');
    await press('resume');
    await press('tools');
    await press('kit1');
    await expect(page.locator('#news')).toContainText('Fuse lit');
    await press('pause');
    await press('restart');
    await expect(page.locator('[data-cmd=resume]')).toHaveText('Enter mine');
    await press('resume');
    await press('tools');
    await expect(page.locator('[data-cmd=kit1]')).toBeEnabled();
});
