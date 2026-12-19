# Shiny Burrows · Expedition release 87cee8d

**Work paused for CrazyGames review.** [Game source](https://github.com/mytriv/shiny-burrows/commit/87cee8d) · [Successful Pages deployment](https://github.com/mytriv/shiny-burrows/actions/runs/50546398880) · [Admin update notes](CRAZYGAMES-UPDATE.txt)

Use this release to reproduce review feedback. The Pages deployment is confirmed. Portal submission, the selected portal build ID and approval are unverified. Keep the candidate unchanged until feedback arrives.

## The game

Shiny Burrows is a single-player mining adventure. A helmeted mole explores a grid of underground passages. Each trip asks the player to choose between making room for more gold, buying supplies and leaving with enough gold for the next star. The map shows a 3D landscape, but movement and excavation use discrete cells. Expedition is the playable mode. The standalone menu also shows a locked Burrows mode. The former 3D demo supplies the animated menu background.

**First trip.** In Acorn Hollow, walk right from the starting point past the bank. Descend at the ladder to 5 m, then dig left. Collect four chunks, climb back up and walk into the bank to reach 4,000 gold. The first star prompt lets you continue or advance. The next two targets are 11,000 and 17,000. Leaving on the surface settles the attempt even if gold remains in the pack.

**Controls.** Tap beside the mole for one action or drag and hold to steer. Release a sustained dig to interrupt it. Use Stop dig or Space to cancel a tap before the layer breaks. Keyboard players use WASD or arrows, I for kits, B for the bank shop, M for the map and Escape for pause. See the [player guide](EXPEDITION.md) for hazards, recovery and equipment.

**Risk and rewards.** A new pack holds 15 chunks worth 1,000 each at the bank. Gems and rescue rewards credit the wallet immediately. Shop purchases reduce the current score and can cost a star. The game warns before such a purchase. Running out of stamina settles the wallet. A sealed tunnel offers restart or the map. Optional return arrows use discovered terrain. The route and stamina estimate can change as hazards move.

## Campaign

The release contains 25 numbered mines, three paired-progression bonus mines, two independent challenge mines and one legendary mine. Each has three gold thresholds. Depth, rescue and surface objectives can add gold. The six totems unlock Heart of the Hill.

| Region | Numbered mines | Extra mine | Totems |
| --- | --- | --- | --- |
| American River | 1–5 | Firefly Relay | None |
| Coloma | 6–10 | Pepper Mill | 6 |
| Lake Tahoe | 11–15 | Aurora Stair | 11 and Aurora Stair |
| Comstock Lode | 16–20 | Badger Switchbacks · challenge | 16 and 20 |
| The Sierras | 21–25 | Thunder Orchard · challenge | 24 |
| Legendary | — | Heart of the Hill | Requires all six |

Mines 1–3 start open. One star in mine 3 unlocks 4 and 5. Clear both mines in each pair to advance. The final pairs are mine 24 with 25, Firefly Relay with Pepper Mill, then Aurora Stair on its own. Both challenges are selectable independently. Finish the attempt to record a totem. Replaying a mine preserves earlier bests.

[Map atlas](campaign-atlas.html) · [Three-star routes and margins](expedition-stars.md) · [Balance comparison](campaign-balance.md)

## Builds and saves

| Build | Entry and persistence |
| --- | --- |
| [Web and Telegram](https://mytriv.github.io/shiny-burrows/) | Local progress and settings. The Pages bootstrap requests vertical swipe suppression in compatible Telegram clients. |
| [Mobile PWA](https://mytriv.github.io/shiny-burrows/mobile/) | Installable web build with a versioned offline cache. Close all older app windows before verifying a new worker. |
| [YouTube Playables](https://mytriv.github.io/shiny-burrows/playables/) | Single document, host pause, sound, cloud progress and campaign star reporting. Outside the host this preview is session-only. |
| [CrazyGames](https://mytriv.github.io/shiny-burrows/crazygames/) | New players enter the first mine directly. SDK Data saves, host mute, gameplay events, completion percentage and between-mine ad callbacks. No FPS control or locked mode. |

The globe button and Settings offer English, Spanish, Brazilian Portuguese, German, French, Ukrainian, Polish, Turkish, Indonesian, Italian, Simplified Chinese, Japanese and Korean. English is the fallback. Standalone remembers the selection locally. YouTube supplies its language and overrides last only for the session. CrazyGames supplies a locale and saves a manual override with preferences.

**Leaderboard disabled.** The portal had no Leaderboard tab at handoff. This release reports campaign completion separately from weekly competition. If invited, follow the [CrazyGames setup](CRAZYGAMES.md#weekly-mine-leaderboard) and rebuild. The proposed ranking uses final wallet gold from a single attempt earning at least one star. Do not advertise live rankings until verified in the portal.

## Maintenance map

| Concern | Source and invariant |
| --- | --- |
| Simulation | [Rules](../src/core/expedition.ts), [guidance](../src/core/expeditionGuide.ts), [return path](../src/core/returnRoute.ts). Keep decisions deterministic and independent of translated text. |
| Content | [Campaign](../src/content/expedition.json) contains 31 playable records. Preserve IDs, journal slots and save compatibility. Eleven extra [fixtures](../tests/levels/archive-fixtures.json) are test data. |
| Runtime | [ExpeditionScene](../src/presentation/phaser/ExpeditionScene.ts) runs under headless Phaser. TypeScript steps at 60 Hz. [Three.js](../src/presentation/three/LanternGallery.ts) renders the mine. The [overlay](../src/presentation/three/ExpeditionView.ts) draws effects and the localized bank sign. DOM controls and [Web Audio](../src/platform/audio.ts) handle feedback. |
| Progress | [Save format](../src/platform/expeditionSave.ts) version 1 stores journal, optional guide and active run. Preserve the local key `shiny-expedition-v1`, layout version, active terrain and unrelated cloud fields. Test restoration during a dig and after settlement. |
| Languages | [Catalog and lookup](../src/i18n/index.ts) match English UI strings to aligned translations. Update all locales and [browser checks](../tests/e2e/languages.spec.ts) when changing source text. |
| Distribution | [Build order](GITHUB-PAGES.md) and [workflow](../.github/workflows/pages.yml). A push to main republishes the site. Platform submissions are separate. |

## Evidence and handoff

- The release passed 308 automated tests and local embedded, Playables and CrazyGames checks. The [campaign replay](../tests/levels/star-replay.test.ts) earns 93 stars and six totems without permanent upgrades. These are known successful routes, not evidence that every player can recover from every decision.
- All four live pages served matching entry bundles and offered 13 languages. Ukrainian switching was checked in phone-sized Chrome. SDK simulations do not establish live ad delivery, physical phone performance or platform approval.
- The local release directory is `releases/87cee8d/`. Upload the contents of `crazygames-upload/` together, preserving `assets/`, `licenses/` and `index.html`. The 13 files total 1,386,403 bytes. Keep `update-notes.txt` outside the upload. The [marketing folder](https://mytriv.github.io/shiny-burrows/marketing/) is public. Generated packages are ignored by Git.

## When review comes back

1. Record the portal build ID, decision and exact feedback. Compare the submitted build with this release before assigning a regression.
2. For a reported issue, capture device, orientation, language, mine, input sequence and whether the save was new or restored. Reproduce against the candidate and add a regression test before changing the affected system.
3. For approval, check the next launch requirements in the portal. Verify fresh entry, save restoration, language persistence, mute and pause on real devices. Confirm leaderboard access separately.
4. Keep Burrows, native ports, Steam integration and any engine migration as separate decisions. No gameplay or balance changes are scheduled by this handoff.
