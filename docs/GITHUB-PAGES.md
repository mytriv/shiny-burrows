# GitHub Pages

Repository: https://github.com/mytriv/shiny-burrows

Game: https://mytriv.github.io/shiny-burrows/

Pushes to `main` run `.github/workflows/pages.yml`: install the locked dependencies with Node22, run unit tests/typecheck/lint, build Vite, and deploy only `dist/` through the official Pages artifact workflow. Vite's existing relative base (`./`) supports the repository subpath without a custom domain or runtime server. No gameplay/engine changes are required.

## Separate YouTube Playables build

The [Playables preview](https://mytriv.github.io/shiny-burrows/playables/) runs the menu and Expedition in one document. The root and /mobile/ releases keep Telegram swipe handling and local saves. Only /mobile/ registers the PWA worker. Only /playables/ loads the YouTube SDK on Pages.

Run these in order to reproduce the deployment. The first build clears dist. The last build creates a self-contained dist/playables directory with relative asset paths and the SDK script before the game module.

```sh
npm run build
node scripts/build-mobile.mjs
npm run build:playables
npm run test:playables
```

The workflow also uploads **shiny-burrows-playables** as a separate Actions artifact with index.html at its root. Use that archive for portal testing. Do not upload the entire Pages site.

Inside YouTube, the host controls readiness, pause, resume, audio and storage. The game loads once, merges existing cloud fields and checkpoints progress and settings. A failed or invalid load disables writes. Completed campaign stars (0–93) are the score dimension. The optional score API receives positive increases after successful saves. The ordinary preview outside YouTube keeps progress only until reload.

The Chrome check simulates SDK events and cloud storage. Run `node scripts/check-playables.mjs https://mytriv.github.io/shiny-burrows/playables/` to check the published files. Run the [official test suite](https://developers.google.com/youtube/gaming/playables/test_suite) separately for platform validation. Publishing Pages does not submit a game to YouTube.

## Verification

Source, tests, notices and development evidence are versioned. Dependencies, generated bundles/browser results and local reference images are ignored. Core/content Git attributes preserve exact bytes across Windows/Linux because preservation regressions check source hashes.

Full browser/performance regressions remain available via `npm run test:browser`; their historical software-renderer limitations remain documented. Deployment CI gates deterministic unit/type/lint/build checks. Published-site input and asset verification is recorded in the latest implementation status; this is not YouTube or physical-device certification.

Run `node scripts/check-pages.mjs` to check the public game with Chromium (install the existing Playwright browser first if needed). It verifies HTTP/assets, movement, mining and gold collection with desktop keyboard, landscape mouse and portrait touch input. An optional first argument selects another deployment URL. All three public-site cases passed on2026-10-24.
