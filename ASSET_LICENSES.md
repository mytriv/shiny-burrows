# Assets and third-party notices

The release uses Three.js geometry and hand-authored SVG icons. The mobile app icons are renders of the Three.js mole. The legacy sprite sheets are excluded from release builds.

The four local PNGs in `public/art` were generated with OpenAI image generation for Shiny Burrows from the player's supplied December 2026 cartoon reference. The reference itself is not shipped. The gameplay assets are the surface panorama, the earth material atlas, the items atlas and the mole pose sheet. Sprite rectangles live in `src/presentation/three/Art.ts`. The game uses no assets from the Bonanza JAR.

Three.js supplies WebGL rendering and MIT-licensed RoundedBoxGeometry. The game draws terrain transitions and damage, creates particle effects and synthesizes short sounds locally. The controls use CSS, inline SVG and system fonts.

Bundled application libraries

| Library | Version | License | Included notice |
| --- | --- | --- | --- |
| Phaser | 3.90.0 | MIT | release-public/licenses/Phaser-MIT.txt |
| EventEmitter3 (Phaser dependency) | 5.0.4 | MIT | release-public/licenses/EventEmitter3-MIT.txt |
| Three.js | 0.180.0 | MIT | release-public/licenses/Three-MIT.txt |

The notices are copied into production output by Vite. Development tools are not bundled in the application: TypeScript (Apache-2.0), Vite/Vitest/ESLint/typescript-eslint (MIT), Playwright (Apache-2.0). Exact dependency versions and transitive licenses are recorded in `package-lock.json` and installed package license files.
