// Run after build-mobile.mjs, or pass a deployed Pages root URL.
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

const server = process.argv[2] ? null : await preview({preview:{host:'127.0.0.1', port:4299}});
const root = process.argv[2] ?? server.resolvedUrls.local[0];
const parent = createServer((_, res) => {
    res.writeHead(200, {'Content-Type':'text/html'});
    res.end('<iframe width="390" height="760"></iframe>');
});
await new Promise(resolve => parent.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({channel:'chrome'});
try {
    for (const mode of ['classic', 'expedition', 'expedition=3d']) {
        const page = await browser.newPage({hasTouch:true});
        const sdk = [];
        page.on('request', request => {
            if (request.url().includes('youtube.com/game_api/')) sdk.push(request.url());
        });
        page.on('pageerror', e => console.error(e.message));
        await page.goto('http://127.0.0.1:' + parent.address().port);
        await page.frames()[1].goto(root + '?' + mode + '#tgWebAppVersion=8.0&tgWebAppPlatform=web');
        assert.deepEqual(sdk, []);
        const game = page.frameLocator('iframe');
        if (mode === 'classic') {
            await game.locator('#game canvas[data-state]').waitFor();
            await game.locator('#pause').tap();
            await game.locator('#choose-mode').waitFor();
        } else {
            await game.locator('[data-cmd=level0]').tap();
            await game.locator('[data-cmd=resume]').tap();
            await game.locator('#shaft[data-cell="4,3"]').waitFor();
            await game.locator('[data-cmd=pause]').tap();
            await game.locator('[data-cmd=restart]').waitFor();
        }
        console.log(mode, 'started and paused inside iframe');
        await page.close();
    }
} finally {
    await browser.close();
    parent.close();
    server?.httpServer.close();
}
