# Assets and third-party notices

The release uses Three.js geometry and hand-authored SVG icons. The mobile app icons are renders of the Three.js mole. The legacy sprite sheets are excluded from release builds.

The legacy PNGs and sprites are excluded from the current Three.js builds. The 31 Shiny Burrows layouts are generated from new waypoints, geology and seed choices in `scripts/design-mines.mjs`. The campaign retains gameplay parameters and aggregate resource budgets from the earlier Bonanza analysis. The game archive, archived layouts and original recordings are excluded from release builds. The 11 off-campaign compatibility fixtures are test-only.

## Music and effects

The two original themes in `src/platform/audio.ts` are written for Shiny Burrows. Orchard uses a lilting plucked melody over a bass pattern on the surface. Geodes uses slower, bell-like notes underground. The Web Audio implementation synthesizes both compositions and all interaction sounds from oscillators and locally generated noise. There are no third-party songs, samples, instrument libraries or streaming services in this score. It can ship with the commercial game without purchasing any music or sample licenses.

Three.js supplies WebGL rendering and MIT-licensed RoundedBoxGeometry. The game draws terrain transitions and damage, creates particle effects and synthesizes short sounds locally. The controls use CSS, inline SVG and system fonts.

Bundled application libraries

| Library | Version | License | Included notice |
| --- | --- | --- | --- |
| Phaser | 3.90.0 | MIT | release-public/licenses/Phaser-MIT.txt |
| EventEmitter3 (Phaser dependency) | 5.0.4 | MIT | release-public/licenses/EventEmitter3-MIT.txt |
| Three.js | 0.180.0 | MIT | release-public/licenses/Three-MIT.txt |

The notices are copied into production output by Vite. Development tools are not bundled in the application: TypeScript (Apache-2.0), Vite/Vitest/ESLint/typescript-eslint (MIT), Playwright (Apache-2.0). Exact dependency versions and transitive licenses are recorded in `package-lock.json` and installed package license files.
