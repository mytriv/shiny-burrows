# Shiny Burrows on CrazyGames

## Portal setup

[Update notes for the portal](CRAZYGAMES-UPDATE.txt)

1. Open the [Developer Portal](https://developer.crazygames.com/) and create an HTML5 submission. Use Shiny Burrows as the title. Open `dist/crazygames` after building, or use the prepared `releases/<commit>/crazygames-upload` folder, and drag `index.html`, `assets` and `licenses` together into the upload zone. Preserve both folders. The portal rejects ZIP archives.
2. Select **CrazyGames SDK Data Module** in Progress Save. The [Data module](https://docs.crazygames.com/sdk/data/) requires this option for both guests and signed-in players. No separate game account or login is needed. A failed read leaves the current session playable without overwriting an existing save.
3. Select English as the default and include Spanish, Brazilian Portuguese, German, French, Ukrainian, Polish, Turkish, Indonesian, Italian, Simplified Chinese, Japanese and Korean. Select mobile support, both orientations and SDK muting. Leave online multiplayer unchecked. Controls include keyboard, mouse and touch. Test desktop and mobile layouts in the portal Preview before enabling the respective devices.
4. Upload the three PNG covers and two silent MP4 previews from `releases/acorn-hollow/crazygames-media` separately. See [cover requirements](https://docs.crazygames.com/requirements/game-covers/). Keep these files outside the game upload.
5. Check the [technical](https://docs.crazygames.com/requirements/technical/) and [gameplay](https://docs.crazygames.com/requirements/gameplay/) criteria in the live portal. Use the current campaign upload and matching gameplay previews. Builds prepared before Acorn Hollow contain different levels.

## Suggested listing

Dig your way through 31 mines as a little mole with a big helmet. Find gold and gems, rescue stranded miners and get your haul back to the bank before you run out of energy. Collect six totems and see if you can earn all 93 stars.

Move and dig with the arrow keys or WASD. On touchscreens, tap an adjacent block or drag and hold to move. Release a hold to interrupt digging, or use Stop dig or Space. Press M for the map, I for equipment, B for the shop and Escape to pause.

## Weekly mine leaderboard

[CrazyGames leaderboards](https://docs.crazygames.com/sdk/leaderboards/) require an invitation. Until the portal exposes the Leaderboard tab, leave the key unset and submit the multilingual build without advertising rankings. CrazyGames displays standings and handles weekly resets.

Use the guide **Finish a mine with the most gold**. Set metric POINTS, descending order, incremental scoring off, minimum 1 and maximum 1000000000 (the saved personal best limit). Use the lowest permitted cooldown to avoid dropping quick clears. The score is the current attempt's final gold after purchases. Clearing any mine with at least one star counts, including a replay or an exhausted run that kept a star. A restart, a zero-star exit, a preview, an autosave or a restored result does not count. Campaign completion still uses lifetime stars out of 93.

After invitation, generate a [client encryption key](https://docs.crazygames.com/sdk/leaderboards-client/) in the portal. Put the same Base64-encoded 32-byte value in the ignored file `.env.crazygames.local` under `VITE_CRAZYGAMES_LEADERBOARD_KEY`. The client key is bundled and visible to players. Never use a server API key. Configure the same value in the CrazyGames build environment for automated releases. Rebuild with `npm run build:crazygames` and check with `npm run test:crazygames` before uploading the contents of `dist/crazygames`.

Run `node scripts/check-crazygames.mjs --leaderboard` for an isolated local test with an ephemeral key and a simulated SDK. Never upload that test build. In portal Preview, check for one `submitScore` event per eligible finish and verify actual standings when enabled. SDK success alone cannot establish server acceptance. Failed reports do not block play or get queued across weekly resets.

## Integration and checks

The [v3 SDK](https://docs.crazygames.com/sdk/intro/) replaces the YouTube script in CrazyGames HTML. New players start directly in the first mine. Pause opens settings and access to the menu. The mode picker, unfinished Burrows mode and FPS controls are excluded. The game reports active play only outside panels and while visible. The host mute setting overrides the local mix.

The completion percentage uses banked campaign stars divided by 93. First-time three-star achievements trigger a celebration. Only an advance from a completed active mine requests a [midgame ad](https://docs.crazygames.com/requirements/ads/). Gameplay is already stopped and the game blocks input until the SDK returns. Audio is muted when an ad starts. Disabled or unfilled ads advance normally. Basic Launch has monetization disabled. The game has no external ads, purchases, chat, user accounts or multiplayer.

Run the following from the project directory with dependencies installed. Build the base game first because Vite clears dist. Chrome is needed for the browser checks and media capture.

```sh
npm run build
node scripts/build-mobile.mjs
npm run build:playables
npm run build:crazygames
npm run test:playables
npm run test:crazygames
npm run capture:crazygames
```

The CI workflow creates separate YouTube and CrazyGames artifacts. The capture command renders covers and records real gameplay from the first mine into dist/crazygames-media. The recording uses a local SDK fixture and does not access a player account. Test cloud restoration across devices, ad delivery, account switching, backgrounding and audio on real devices in CrazyGames Preview. Local SDK tests cannot certify the portal configuration or guarantee acceptance.
