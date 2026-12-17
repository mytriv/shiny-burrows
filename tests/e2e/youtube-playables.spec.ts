import { expect, test, type Page } from '@playwright/test';
import { stubPlayablesSdk } from './playables-sdk-route';

type HostWindow = Window & {
    ytgame?: {
        IN_PLAYABLES_ENV: boolean;
        game: { firstFrameReady(): void; gameReady(): void; loadData(): Promise<string>; saveData(data: string): Promise<void> };
        system: { isAudioEnabled(): boolean; onAudioEnabledChange(cb: (enabled: boolean) => void): () => void; onPause(cb: () => void): () => void; onResume(cb: () => void): () => void };
    };
    __ytTrace?: string[];
    __ytResolveLoad?: (data: string) => void;
    __ytPause?: () => void;
    __ytResume?: () => void;
    __ytAudio?: (enabled: boolean) => void;
    __ytSaves?: string[];
};

const trace = (page: Page) => page.evaluate(() => (window as HostWindow).__ytTrace ?? []);
const dataState = (page: Page) => page.locator('#game canvas').getAttribute('data-state');

test('Playables waits for cloud load, gates input, and pauses/resumes through the host SDK', async ({ page }) => {
    await stubPlayablesSdk(page);
    await page.addInitScript(() => {
        const host = window as HostWindow;
        const events: string[] = [];
        host.__ytTrace = events;
        host.__ytSaves = [];
        host.ytgame = {
            IN_PLAYABLES_ENV: true,
            game: {
                firstFrameReady: () => events.push('firstFrameReady'),
                gameReady: () => events.push('gameReady'),
                loadData: () => { events.push('loadData'); return new Promise<string>(resolve => { host.__ytResolveLoad = resolve; }); },
                saveData: data => { events.push('saveData'); host.__ytSaves?.push(data); return Promise.resolve(); },
            },
            system: {
                isAudioEnabled: () => true,
                onAudioEnabledChange: callback => { host.__ytAudio = callback; return () => undefined; },
                onPause: callback => { host.__ytPause = callback; return () => undefined; },
                onResume: callback => { host.__ytResume = callback; return () => undefined; },
            },
        };
    });
    await page.goto('/?classic');
    await expect.poll(() => trace(page)).toContain('loadData');
    const before = JSON.parse(await dataState(page) ?? '{}') as { player: { position: { x: number } } };
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
    const stillLoading = JSON.parse(await dataState(page) ?? '{}') as { player: { position: { x: number } } };
    expect(stillLoading.player.position.x).toBe(before.player.position.x);
    expect(await trace(page)).not.toContain('gameReady');

    await page.evaluate(() => (window as HostWindow).__ytResolveLoad?.(''));
    await expect.poll(() => trace(page)).toContain('gameReady');
    const calls = await trace(page);
    expect(calls.indexOf('firstFrameReady')).toBeLessThan(calls.indexOf('loadData'));
    expect(calls.indexOf('loadData')).toBeLessThan(calls.indexOf('gameReady'));
    await expect(page.locator('#sound')).toBeHidden();
    await page.evaluate(() => (window as HostWindow).__ytAudio?.(false));

    await page.evaluate(() => (window as HostWindow).__ytPause?.());
    await expect(page.locator('main')).toHaveJSProperty('inert', true);
    await expect.poll(async () => (await page.evaluate(() => (window as HostWindow).__ytSaves ?? [])).length).toBeGreaterThan(0);
    const saved = await page.evaluate(() => JSON.parse((window as HostWindow).__ytSaves?.at(-1) ?? '{}') as { schemaVersion: number });
    expect(saved.schemaVersion).toBe(1);
    const pausedState = JSON.parse(await dataState(page) ?? '{}') as { tick: number };
    await page.waitForTimeout(100);
    expect((JSON.parse(await dataState(page) ?? '{}') as { tick: number }).tick).toBe(pausedState.tick);
    const finalTrace = await trace(page);
    expect(finalTrace.lastIndexOf('loadData')).toBeLessThan(finalTrace.lastIndexOf('saveData'));

    await page.evaluate(() => (window as HostWindow).__ytResume?.());
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
    await expect.poll(async () => JSON.parse(await dataState(page) ?? '{}').paused).toBe(false);
});

test('preserves unreadable cloud progress and never writes over it', async ({ page }) => {
    await stubPlayablesSdk(page);
    await page.addInitScript(() => {
        const host = window as HostWindow;
        const events: string[] = [];
        host.__ytTrace = events;
        host.__ytSaves = [];
        host.ytgame = {
            IN_PLAYABLES_ENV: true,
            game: {
                firstFrameReady: () => events.push('firstFrameReady'),
                gameReady: () => events.push('gameReady'),
                loadData: async () => '{"schemaVersion":999,"save":"must-survive"}',
                saveData: data => { host.__ytSaves?.push(data); return Promise.resolve(); },
            },
            system: {
                isAudioEnabled: () => true,
                onAudioEnabledChange: callback => { host.__ytAudio = callback; return () => undefined; },
                onPause: callback => { host.__ytPause = callback; return () => undefined; },
                onResume: callback => { host.__ytResume = callback; return () => undefined; },
            },
        };
    });
    await page.goto('/?classic');
    await expect.poll(() => trace(page)).toContain('gameReady');
    await expect(page.locator('#platform-notice')).toContainText('will not be overwritten');
    await page.evaluate(() => (window as HostWindow).__ytPause?.());
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => (window as HostWindow).__ytSaves)).toEqual([]);
});

test('preserves the paused game and reachable controls across extreme aspect ratios', async ({ page }) => {
    await stubPlayablesSdk(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?classic');
    const canvas = page.locator('#game canvas');
    await expect(canvas).toHaveAttribute('data-state', /"status":"playing"/);
    await page.keyboard.press('Escape');
    await expect.poll(async () => JSON.parse(await dataState(page) ?? '{}').paused).toBe(true);
    const frozen = JSON.parse(await dataState(page) ?? '{}') as { tick: number; wallet: number; player: { position: { x: number; y: number } } };

    // Cover every non-exhaustive aspect ratio named in Google's design guide.
    for (const [width, height] of [
        [288, 1024],  // 9:32
        [360, 840],   // 9:21
        [360, 640],   // 9:16
        [768, 1024],  // 3:4
        [768, 768],   // 1:1
        [1024, 768],  // 4:3
        [1280, 720],  // 16:9
        [1260, 540],  // 21:9
        [1920, 540],  // 32:9
    ] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(60);
        const current = JSON.parse(await dataState(page) ?? '{}') as typeof frozen;
        expect(current.tick).toBe(frozen.tick);
        expect(current.wallet).toBe(frozen.wallet);
        expect(current.player.position).toEqual(frozen.player.position);
        // The equipment popup also has a data-action button, hidden while paused.
        const bounds = await page.locator('nav button[data-action]').evaluateAll(buttons => buttons.map(button => {
            const rect = button.getBoundingClientRect();
            return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
        }));
        expect(bounds).toHaveLength(4);
        for (const button of bounds) {
            expect(button.width).toBeGreaterThanOrEqual(44);
            expect(button.height).toBeGreaterThanOrEqual(44);
            expect(button.left).toBeGreaterThanOrEqual(-1);
            expect(button.right).toBeLessThanOrEqual(width + 1);
            expect(button.bottom).toBeLessThanOrEqual(height + 1);
        }
    }
});
