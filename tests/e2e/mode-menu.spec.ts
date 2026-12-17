import { expect, test } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';

test('all four modes open from the landing page and return to it', async ({ page }) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto('/');
    const lobby = page.getByRole('navigation', { name: 'Choose a mode' });
    await expect(lobby.getByRole('link')).toHaveCount(4);
    await lobby.getByRole('link', { name: /Classic/ }).tap();
    await page.locator('#pause').tap();
    await page.locator('#choose-mode').tap();
    await lobby.getByRole('link', { name: /Expedition Explore/ }).tap();
    await expect(page.locator('[data-cmd=level0]')).toBeEnabled();
    await page.locator('[data-cmd=menu]').tap();
    await lobby.getByRole('link', { name: /Expedition 3D/ }).tap();
    await expect(page.locator('#card h1')).toHaveText('Expedition 3D');
    await expect(page.locator('#shaft canvas')).toHaveAttribute('data-view','3d');
    await page.locator('[data-cmd=menu]').tap();
    await lobby.getByRole('link', { name: /3D Demo/ }).tap();
    await expect(page.locator('canvas')).toBeVisible();
    await page.getByRole('link', { name: /Mode menu/ }).tap();
    await expect(lobby).toBeVisible();
});
