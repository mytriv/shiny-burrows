# GitHub Pages

Repository: https://github.com/mytriv/shiny-burrows

Game: https://mytriv.github.io/shiny-burrows/

Pushes to `main` run `.github/workflows/pages.yml`: install the locked dependencies with Node22, run unit tests/typecheck/lint, build Vite, and deploy only `dist/` through the official Pages artifact workflow. Vite's existing relative base (`./`) supports the repository subpath without a custom domain or runtime server. No gameplay/engine changes are required.

## Separate YouTube Playables build

The [Playables preview](https://mytriv.github.io/shiny-burrows/playables/) runs the menu and Expedition in one document. The root and /mobile/ releases keep Telegram swipe handling and local saves. Only /mobile/ registers the PWA worker. Only /playables/ loads the YouTube SDK on Pages.

Run these in order to reproduce the deployment. The first build clears dist. Run the browser suite before the mobile script changes the base HTML. The platform builds use separate subdirectories. The final four commands check the embedded client and simulated SDKs locally.

```sh
npm run build
npm run test:browser
node scripts/build-mobile.mjs
npm run build:playables
npm run build:crazygames
node scripts/check-embedded.mjs
npm run test:playables
npm run test:crazygames
node scripts/check-crazygames.mjs --leaderboard
```

The workflow also uploads **shiny-burrows-playables** as a separate Actions artifact with index.html at its root. Use that archive for portal testing. Do not upload the entire Pages site.

Inside YouTube, the host controls readiness, pause, resume, audio and storage. The game loads once, merges existing cloud fields and checkpoints progress and settings. A failed or invalid load disables writes. Completed campaign stars (0–93) are the score dimension. The optional score API receives positive increases after successful saves. The ordinary preview outside YouTube keeps progress only until reload.

The Chrome check simulates SDK events and cloud storage. Run `node scripts/check-playables.mjs https://mytriv.github.io/shiny-burrows/playables/` to check the published files. Run the [official test suite](https://developers.google.com/youtube/gaming/playables/test_suite) separately for platform validation. Publishing Pages does not submit a game to YouTube.

## CrazyGames

The [CrazyGames preview](https://mytriv.github.io/shiny-burrows/crazygames/) uses the dedicated SDK build. The workflow retains **shiny-burrows-crazygames** as an artifact. Extract it before uploading its contents. See [portal instructions](CRAZYGAMES.md) and [release evidence](RELEASE-87cee8d.md). The leaderboard test creates an isolated build with a temporary key. Keep it out of release packages.

## Verification

Source, tests, notices and development evidence are versioned. Dependencies, generated bundles/browser results and local reference images are ignored. Core/content Git attributes preserve exact bytes across Windows/Linux because preservation regressions check source hashes.

Full browser/performance regressions remain available via `npm run test:browser`; their historical software-renderer limitations remain documented. Deployment CI gates deterministic unit/type/lint/build checks. Published-site input and asset verification is recorded in the latest implementation status; this is not YouTube or physical-device certification.

Run `node scripts/check-pages.mjs` to check the public game with Chromium (install the existing Playwright browser first if needed). It verifies HTTP/assets, movement, mining and gold collection with desktop keyboard, landscape mouse and portrait touch input. An optional first argument selects another deployment URL. All three public-site cases passed on2026-10-24.
