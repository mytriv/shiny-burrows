import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig(({mode}) => ({
    base: './',
    publicDir: 'release-public',
    test: { include: ['tests/unit/**/*.test.ts', 'tests/levels/**/*.test.ts'] },
    ...((mode === 'playables' || mode === 'crazygames') && {
        resolve: { alias: [{
            find: /^phaser$/,
            replacement: fileURLToPath(new URL('./src/platform/playablesPhaser.js', import.meta.url)),
        }] },
        plugins: [{
            name: 'crazygames-html',
            transformIndexHtml(html:string) {
                return mode !== 'crazygames' ? html : html
                    .replace('https://www.youtube.com/game_api/v1','https://sdk.crazygames.com/crazygames-sdk-v3.js')
                    .replace(/<label>FPS counter.*?<\/label>/,'');
            }
        }, {
            name: 'playables-headless-phaser',
            enforce: 'pre' as const,
            transform(code: string, id: string) {
                if (!id.includes('/phaser/src/') || !id.endsWith('.js')) return;
                // Phaser's source expects its bundler to replace these typeof flags.
                return code.replace(/typeof (?:CANVAS_RENDERER|WEBGL_RENDERER|FEATURE_SOUND|PLUGIN_CAMERA3D|PLUGIN_FBINSTANT|WEBGL_DEBUG)\b/g, 'false');
            },
        }],
        build: {
            chunkSizeWarningLimit: 512 * 1024 / 1000, // Vite uses decimal kB.
            rollupOptions: { output: {
                manualChunks(id: string) {
                    if (id.includes('/node_modules/phaser/')) return 'phaser-headless';
                    if (id.includes('/src/content/expedition.json')) return 'mines';
                    if (id.includes('/node_modules/three/')) return 'three';
                },
            } },
        },
    }),
}));
