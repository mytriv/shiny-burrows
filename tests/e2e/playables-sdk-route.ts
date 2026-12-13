import type { Page } from '@playwright/test';

/** Local browser suites mock only the required YouTube bootstrap script. */
export function stubPlayablesSdk(page: Page): Promise<void> {
    return page.route('https://www.youtube.com/game_api/v1', route => route.fulfill({
        contentType: 'text/javascript',
        body: 'window.ytgame ||= { IN_PLAYABLES_ENV: false };',
    }));
}
