import { defineConfig } from 'vitest/config';
export default defineConfig({
    base: './',
    build: { rollupOptions: { input: ['index.html', 'lantern-hollow.html'] } },
    test: { include: ['tests/unit/**/*.test.ts', 'tests/levels/**/*.test.ts'] },
});
