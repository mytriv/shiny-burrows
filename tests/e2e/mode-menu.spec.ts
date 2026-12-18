import { expect, test } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';
import { existsSync } from 'node:fs';

test('only Expedition can launch, Burrows remains locked across rotation', async ({page}) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({width:390,height:802});
    await page.goto('/');
    await expect(page.locator('#menu canvas')).toBeVisible();
    await expect(page.locator('#mode')).toHaveText('Expedition');
    await page.getByLabel('Next mode').tap();
    await expect(page.locator('#mode')).toContainText('Burrows');
    await expect(page.locator('#play')).toBeDisabled();
    await page.setViewportSize({width:802,height:390});
    await expect(page.locator('#play')).toBeDisabled();
    await page.getByLabel('Next mode').tap();
    await expect(page.locator('#mode')).toHaveText('Expedition');
    await page.locator('#play').tap();
    await expect(page.locator('#card h1')).toHaveText('Expedition');
    await expect(page.locator('#shaft canvas[data-view]')).toHaveAttribute('data-view','3d');
    await page.locator('[data-cmd=menu]').tap();
    await expect(page.locator('#play')).toBeEnabled();
});

test('release excludes old artwork and standalone demo', () => {
    for(const path of ['dist/lantern-hollow.html','dist/art']) expect(existsSync(path)).toBe(false);
});
