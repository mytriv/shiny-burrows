import { defineConfig } from '@playwright/test';
const testPort = process.env.SHINY_BURROWS_TEST_PORT ?? '4197';
export default defineConfig({
  // Phaser/GPU acceptance runs share this workstation; serialize real input cases.
  workers: 1, testDir: './tests/e2e', use: { baseURL: `http://127.0.0.1:${testPort}`, browserName: 'chromium', channel: 'chrome', hasTouch: true },
  webServer: { command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${testPort} --strictPort`, port: Number(testPort), reuseExistingServer: false },
});

