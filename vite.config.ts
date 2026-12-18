import { defineConfig } from 'vitest/config';
export default defineConfig({
    base: './',
    publicDir: 'release-public',
    test: { include: ['tests/unit/**/*.test.ts', 'tests/levels/**/*.test.ts'] },
});
