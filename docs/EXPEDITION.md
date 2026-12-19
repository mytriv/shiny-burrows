# Expedition

Choose **Expedition** on the home screen and press **Play**. The previous Expedition 3D link and save data are supported. The standalone menu also shows Burrows, locked during development. CrazyGames starts new players directly in Acorn Hollow.

Swipe left or right on the region map, use the arrows on the sign, or press the left and right arrow keys. Select an open mine to see its next gold target and personal best. Press **Play** or tap the selected mine again to enter. The chest is a side trip. The final gate opens with six totems. Returning from a mine brings you back to its region.

The [region picker](../src/presentation/phaser/RegionPicker.ts) projects touch targets onto a [Three.js landscape](../src/presentation/three/RegionWorld.js) using the existing renderer. Only the current region is built. Static scenery is instanced, shadows are baked on entry, and disabling motion stops idle rendering. The routes illustrate geography. The journal and challenge rules still determine which mines are open.

Tap next to the mole for a single action. Drag anywhere on the mine to reveal the floating thumbstick. Hold away from the starting point to keep walking or digging, change direction by steering, and release or return to center to stop a sustained dig. Walking and climbing finish the current step. Ice still carries the mole until the slide ends. These gestures also work with a mouse.

The [gallery](../src/presentation/three/LanternGallery.ts) draws visible cells as batches of instanced meshes and uses the [same mole model](../src/presentation/three/LanternMole.ts) as Lantern Hollow. Its fixed orthographic view preserves the grid and fog. The landscape, mine, gas and overview are rendered with geometry. The 3D game does not load the Classic PNG sheets. Text, warning highlights and controls remain screen overlays. Map targeting stays in the original coordinate system.

For Playables, the host controls pause, resume, mute and cloud storage. The standalone web game uses local storage. The dedicated Playables preview outside YouTube keeps progress only until reload. [Browser coverage](../tests/e2e/expedition-3d.spec.ts) compares both links at the same tick during excavation, checks restoration across sessions and simulates host controls. The [geometry test](../tests/levels/lantern-gallery.test.ts) checks mesh transforms and verifies the renderer leaves all 42 mine states untouched. It does not measure phone GPU performance. Live YouTube testing and certification remain outstanding.

## Direction lock

On a touchscreen, drag until the joystick reaches the open padlock. When the ring turns green and the lock closes, lift your finger. The mole keeps walking, climbing or digging in that direction at the usual speed and stamina cost. A short drag still stops on release. Pull back toward the center before lifting to avoid locking.

You can also tap the padlock below the counters and choose an arrow. The locked button shows the current direction. Tap it or the mine to stop. A new swipe switches back to manual control. Space stops automatic input and a direction key takes over. A walk or climb already in progress finishes its step. Ice can still carry the mole. A blocked step, pause or opening the map clears the lock. The lock is temporary and is never stored in a save.

## Digging and returning

A quick tap digs once. Tap **Stop dig** in the dock, tap the mole, press **Space** or steer elsewhere to cancel before the current layer breaks. Releasing a sustained hold also cancels the dig. Completed layers stay mined. The cancelled swing costs no stamina and gives no loot. Fuses and cave-ins keep counting down.

Turn on **Way back to surface** in Settings or **Way back** in Pause for mint arrows in the shaft and on the map. The route follows revealed open passages to ground level. It does not lead to hidden tiles or guarantee a safe trip to BANK. Low-stamina warnings work independently. Shop purchases that would reduce the current star count show the resulting balance and require confirmation. Your recorded best stays safe.

## Guided play

In the first mine, walk right past the bank and descend the ladder. Dig down to 5 m and then left. Collect at least four chunks and return to BANK. Tips appear when new equipment, resources or dangers enter play. Dismiss them with × or revisit **Pause → Mining guide**. Seen tips are stored with your save.

Each new star tier offers a choice. On the surface, **Next mine** records the current score and opens the next eligible mine. **Continue digging** keeps the attempt open. Underground you can request a reminder when you reach the surface. If a single reward crosses several thresholds, the prompt shows the highest tier reached. Spending and earning the same tier again does not repeat the prompt.

The **Leave** button is available at ground level (0 m) and asks for confirmation. Walk into BANK before leaving to count carried gold. The pause menu follows the same surface rule. Running out of stamina still ends the attempt automatically.

Use the globe on the main menu or Language in Settings to switch languages. Settings also controls music, sound effects, tips, route guidance and extra animations. CrazyGames hides the FPS option. Both hosted versions respect platform audio settings.

**Game over** appears when stamina runs out or a sealed underground pocket has no productive move. Exhaustion settles the score. A sealed pocket offers restart or the mine map and preserves earlier records. A pending blast or timed cave-in delays the check. When a recovery is uncertain you can keep exploring. Nothing restarts automatically. See the [campaign audit](expedition-audit.md) for coverage and limits.

## How to play

* Pick a mine. Use arrows, WASD or direct touch. Tap for an action or hold to repeat. Dig sideways or down. Once a cell is open, move again to enter it. Vertical connections gain ladder rungs. Resources can also be worked from below.
* Carry gold back to the surface bank. Gems and rescue awards go directly to the wallet. The pack holds 15 chunks initially. Returning early can protect a haul, but the journey costs stamina. Spending money can lower your current star rating.
* Press **B** at the bank for supplies or rest. Underground caches pause play until closed. Take what you want before leaving. Press **I** to choose a kit. Horizontal charges choose their direction from nearby walls. Red rock requires explosives. Dark bedrock blocks them. Use a support in an unstable tunnel or leave before the roof falls.
* **M** toggles the overview. Tap the map to close it or aim a depth map. Glitter marks a lead. More exclamation marks after the mine name suggest more nearby ore. Green gas slows movement. Ice forces a slide. A wandering thief can take carried gold. The red burrower drains stamina. Step toward an actor to strike it. Reach an SOS cell to rescue its miner.
* Pause with **Escape** or **Ⅱ** to see milestones and optional objectives. Choose **Leave mine** at the surface to record a score or **Retry** to reset the mine. Running out of stamina settles the attempt. Only banked gold and direct awards count. Completed attempts retain their best score and stars.
* The three opening mines are available together. Earn a star in the third, then clear both members of each pair. The six totems unlock the Legendary Mine. Badger Switchbacks and Thunder Orchard are independent challenges. See the [campaign table](RELEASE-87cee8d.md#campaign) for the totems and unlock sequence.

## Campaign data

The game loads [31 checked-in layouts](../src/content/expedition.json). The [generator](../scripts/expedition.mjs) combines [mine design rules](../scripts/design-mines.mjs), [balance data](../scripts/campaign-balance.json) and [seeds](../scripts/campaign-seeds.json). Run `node scripts/expedition.mjs --check` from the project root to verify the data without writing it. Running the generator without that flag replaces the campaign JSON.

Historical archive research informed the rules below. The redesigned maps use their own generator. Eleven [archive fixtures](../tests/levels/archive-fixtures.json) extend compatibility testing to 42 records. The game ships only the 31 campaign mines. See the [balance comparison](campaign-balance.md) for the layout changes.

## Simulation

[The TypeScript rules](../src/core/expedition.ts) use a mutable per-attempt copy of the grids and a persistent journal. Phaser runs headless and supplies scene updates. Input drives fixed 60 Hz simulation steps, with a 150 ms catch-up cap. Active movement interpolates between cells. Menus stop the clock. The [view](../src/presentation/three/ExpeditionView.ts) combines an orthographic Three.js scene with a canvas overlay for labels and effects. Active rendering targets 60 FPS. The viewport limits pixel ratio to 2 and the drawing area to 1.6 million pixels. [Web Audio](../src/platform/audio.ts) synthesizes music and effects.

| Source evidence | Expedition rules |
| --- | --- |
| `ao`, `ae`, `at`, `ap` | Foreground takes precedence. Remove 43 → 42 → 41 before reaching the substrate. Hardened material goes 53 → 58 → 30. Type 44 blocks excavation and blasts. Types 56 and 63–65, 67–73 require blasts. |
| `ap.c`, `k` | Types 31–37 hold 1, 2, 3, 5, 6, 8 and 15 chunks. Type 38 starts with six. Each withdrawal decrements a separate reserve. Types 40 and 39 pay 2,000 and 1,000 in sequence. |
| `k`, `u`, `ap.h/i` | Starting stamina is 40 times the stored field plus 40. Movement normally spends one point per five steps before upgrades. Banking pays 1,000 per chunk. Stock and prices come from each record. Capacity tiers are 15, 20, 25 and 30. Upgrade costs are 25,000, 50,000 and 75,000. |
| `k.i`, `k.k`, `am` | Type 48 rolls a Pandora effect. Type 49 pays 50,000 plus 2,000 objective credit. Type 50 opens free supplies. Miners pay 20,000 each plus 2,000 for the full group. Depth and surface objectives award 2,000 each. Stars compare the wallet to the three recorded milestones. |
| `af`, `ap.d`, `ac`, `ak`, `ba` | Charge lengths are 3 and 5 horizontally, 5 down and 5 up. Collapse checks use zone and roof weights with up to 20 warnings. Actions advance the warning before a timed fall. Lava regions grow and cool near ice. Gas slows travel and can ignite. Actors use per-record limits and schedules. |
| `r`, `k.e`, `ap.b` | Slots 0–2 start open. Paired progression ends at 27. Totem slots are 5, 10, 15, 19, 23 and 27. Collecting all six opens 39. |

## Where fidelity remains uncertain

* Slots 25–27 use the verified pair scan. Slots 28 and 29 have menu links and start in state 4. No verified change from state 4 to playable was located. They appear as directly selectable **Challenge** entries outside the paired unlock sequence. Scores and purchased upgrades share the journal. Rest provides stamina. No speculative chat unlock was added. The remaining reference records are test fixtures.
* This is a deterministic TypeScript adaptation. The random generator, exact scheduling of simultaneous hits, lava growth choices, gas diffusion and ignition, actor placement and pursuit, warning animation duration, rubble propagation, blast targeting and displaced ore distribution have not been matched frame by frame. The blast overlay indicates the affected cells. The player can survive a collapse at their position with a dropped chunk. A support protects its cell and upgraded neighbors.
* Fog reveal radii, hidden-region handling, the nearby resource indicator, map effects, Pandora gold-trail targeting, support upgrade reach, rest limits and cache reset behavior are interpretations. The type-8 marker lists remain available as data without scripted tutorials. No separate winch action was confirmed in the shop dispatch. Chat dialogue, original cutscenes, music and Java phone menus are not reproduced.
* The game uses a separate expedition scene, custom touch controls and explicit attempt settlement. Secondary goals award credit independently of the cash thresholds. Totems commit at settlement. Upgrades commit when bought. No automatic transfer of Classic currency, settings or items occurs.
* Standalone saves use `shiny-expedition-v1` in local storage. The Playables host uses the `expedition` field alongside Classic progress. The [save codec](../src/platform/expeditionSave.ts) retains seed, clocks, ongoing actions, terrain, fog, tools, stock, actors, objectives and hazards. A failed load disables expedition writes. The combined host payload is limited to 500 KiB. Cloud tests use a mock SDK.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

The [route test](../tests/levels/expedition.test.ts) checks all records and plays the 31 menu entries, including the two separate challenges. The planner can see through fog. It issues directional inputs, buys kits, closes supply menus, uses tools and waits for actions. It checks milestones, rescues, depth, return, totems, unlocks and save decoding. The separate [three-star replay](../tests/levels/star-replay.test.ts) earns all 93 stars. See the [balance audit](expedition-audit.md) for methods and limitations. [Unit tests](../tests/unit/expedition.test.ts) isolate interactions and deterministic restoration. [Browser tests](../tests/e2e/expedition.spec.ts) exercise a mining and banking trip, replay, mode switching, touch controls, reload, trading restrictions and host storage. Chrome touch emulation is the mobile check. Physical-device performance and the live Playables host remain unverified.
