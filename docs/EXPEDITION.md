# Expedition

Choose **Expedition** on the home screen and press **Play**. The previous Expedition 3D link and save data are supported. The only other menu choice is Burrows, which is locked during development.

Tap next to the mole for a single action. Drag anywhere on the mine to reveal the floating thumbstick. Hold away from the starting point to keep walking or digging, change direction by steering, and release or return to center to stop after the current action. Ice still carries the mole until the slide ends. These gestures also work with a mouse.

The [gallery](../src/presentation/three/LanternGallery.ts) draws visible cells as batches of instanced meshes and uses the [same mole model](../src/presentation/three/LanternMole.ts) as Lantern Hollow. Its fixed orthographic view preserves the grid and fog. The landscape, mine, gas and overview are rendered with geometry. The 3D game does not load the Classic PNG sheets. Text, warning highlights and controls remain screen overlays. Map targeting stays in the original coordinate system.

For Playables, the host controls pause, resume, mute and cloud storage. The standalone preview uses local storage. [Browser coverage](../tests/e2e/expedition-3d.spec.ts) compares both links at the same tick during excavation, checks restoration across sessions and simulates host controls. The [geometry test](../tests/levels/lantern-gallery.test.ts) checks mesh transforms and verifies the renderer leaves all 42 mine states untouched. It does not measure phone GPU performance. Live YouTube testing and certification remain outstanding.

## Guided play

In the first mine, walk right past the bank and descend the ladder. Dig down to 7 m and then right. Collect at least four chunks and return to BANK. Tips appear when new equipment, resources or dangers enter play. Dismiss them with × or revisit **Pause → Mining guide**. Seen tips are stored with your save.

Each new star tier offers a choice. On the surface, **Next mine** records the current score and opens the next eligible mine. **Continue digging** keeps the attempt open. Underground you can request a reminder when you reach the surface. If a single reward crosses several thresholds, the prompt shows the highest tier reached. Spending and earning the same tier again does not repeat the prompt.

The **Leave** button is available at ground level (0 m) and asks for confirmation. Walk into BANK before leaving to count carried gold. The pause menu follows the same surface rule. Running out of stamina still ends the attempt automatically.

Use the sliders button on the main menu for sound effects, tips, extra animations and FPS. YouTube controls sound in Playables.

If the connected tunnel has no bank, rescue, diggable exit or useful blast, the game offers a fresh attempt. It never restarts automatically. This check detects enclosed pockets, not whether the remaining stamina and gold are enough for a star.

## How to play

* Pick a mine. Use arrows, WASD or direct touch. Tap for an action or hold to repeat. Dig sideways or down. Once a cell is open, move again to enter it. Vertical connections gain ladder rungs. Resources can also be worked from below.
* Carry gold back to the surface bank. Gems and rescue awards go directly to the wallet. The pack holds 15 chunks initially. Returning early can protect a haul, but the journey costs stamina. Spending money can lower your current star rating.
* Press **B** at the bank for supplies or rest. Underground caches pause play until closed. Take what you want before leaving. Press **I** to choose a kit. Horizontal charges choose their direction from nearby walls. Red rock requires explosives. Dark bedrock blocks them. Use a support in an unstable tunnel or leave before the roof falls.
* **M** toggles the overview. Tap the map to close it or aim a depth map. Glitter marks a lead. More exclamation marks after the mine name suggest more nearby ore. Green gas slows movement. Ice forces a slide. A wandering thief can take carried gold. The red burrower drains stamina. Step toward an actor to strike it. Reach an SOS cell to rescue its miner.
* Pause with **Escape** or **Ⅱ** to see milestones and optional objectives. Choose **Leave mine** at the surface to record a score or **Retry** to reset the mine. Running out of stamina settles the attempt. Only banked gold and direct awards count. Completed attempts retain their best score and stars.
* The three opening mines are available together. Earn a star in the third, then clear both members of each pair. The six totems unlock the Legendary Mine. Two additional menu-bound challenges have unverified unlocks, as described below.

## Layout provenance and conversion

The supplied S40 240×320 archive is identified by its SHA-256 in [the converter](../scripts/expedition.mjs). Source references in the parent workspace are `tools/bonanza-levels/README.md`, `LAYOUT-MATRIX.md`, `SHINY-BURROWS-COMPATIBILITY.md`, the atlas at `output/index.html`, the extracted index and individual records, and the named Java analysis under `tools/shiny-burrows-bonanza-analysis-20261023/named`.

Run these from `shiny-burrows` with that workspace present.

```sh
node scripts/expedition.mjs --check
node scripts/expedition.mjs
```

The first command compares the checked-in JSON against a full conversion. The second regenerates only `src/content/expedition.json`. Both work from the extracted records. The game and tests use the checked-in output without needing the JAR. All 42 records retain their dimensions, spawn, resolved base and foreground types in row-major order, shop, costs, entry inventory, rewards, rescue points, collapse and visibility regions, actor settings and markers. Raw graphics indices, strings unrelated to gameplay and ignored bytes remain in the analysis files. No layouts were traced from images.

## Simulation

[The TypeScript rules](../src/core/expedition.ts) use a mutable per-attempt copy of the grids and a persistent journal. Phaser runs headless and supplies scene updates. Input drives fixed 60 Hz simulation steps, with a 150 ms catch-up cap. Active movement interpolates between cells. Menus stop the clock. The [Three.js view](../src/presentation/three/ExpeditionView.ts) composites the current viewport into a canvas texture on an orthographic plane. It reuses the mole, terrain and items and draws new bank, creature, hazard and effect art. It caps the drawing area at one megapixel and updates at approximately 30 Hz. Audio cues use synthesized Web Audio tones.

| Source evidence | Expedition rules |
| --- | --- |
| `ao`, `ae`, `at`, `ap` | Foreground takes precedence. Remove 43 → 42 → 41 before reaching the substrate. Hardened material goes 53 → 58 → 30. Type 44 blocks excavation and blasts. Types 56 and 63–65, 67–73 require blasts. |
| `ap.c`, `k` | Types 31–37 hold 1, 2, 3, 5, 6, 8 and 15 chunks. Type 38 starts with six. Each withdrawal decrements a separate reserve. Types 40 and 39 pay 2,000 and 1,000 in sequence. |
| `k`, `u`, `ap.h/i` | Starting stamina is 40 times the stored field plus 40. Movement normally spends one point per five steps before upgrades. Banking pays 1,000 per chunk. Stock and prices come from each record. Capacity tiers are 15, 20, 25 and 30. Upgrade costs are 25,000, 50,000 and 75,000. |
| `k.i`, `k.k`, `am` | Type 48 rolls a Pandora effect. Type 49 pays 50,000 plus 2,000 objective credit. Type 50 opens free supplies. Miners pay 20,000 each plus 2,000 for the full group. Depth and surface objectives award 2,000 each. Stars compare the wallet to the three recorded milestones. |
| `af`, `ap.d`, `ac`, `ak`, `ba` | Charge lengths are 3 and 5 horizontally, 5 down and 5 up. Collapse checks use zone and roof weights with up to 20 warnings. Actions advance the warning before a timed fall. Lava regions grow and cool near ice. Gas slows travel and can ignite. Actors use per-record limits and schedules. |
| `r`, `k.e`, `ap.b` | Slots 0–2 start open. Paired progression ends at 27. Totem slots are 5, 10, 15, 19, 23 and 27. Collecting all six opens 39. |

## Where fidelity remains uncertain

* Slots 25–27 use the verified pair scan. Slots 28 and 29 have menu links and start in state 4. No verified change from state 4 to playable was located. They appear as directly selectable **Challenge** entries outside the paired unlock sequence. Scores and purchased upgrades share the journal. Rest provides stamina. No speculative chat unlock was added. Slots 30–38, 40 and the unlisted record remain data-only.
* This is a deterministic TypeScript adaptation. The random generator, exact scheduling of simultaneous hits, lava growth choices, gas diffusion and ignition, actor placement and pursuit, warning animation duration, rubble propagation, blast targeting and displaced ore distribution have not been matched frame by frame. The blast overlay indicates the affected cells. The player can survive a collapse at their position with a dropped chunk. A support protects its cell and upgraded neighbors.
* Fog reveal radii, hidden-region handling, the nearby resource indicator, map effects, Pandora gold-trail targeting, support upgrade reach, rest limits and cache reset behavior are interpretations. The type-8 marker lists remain available as data without scripted tutorials. No separate winch action was confirmed in the shop dispatch. Chat dialogue, original cutscenes, music and Java phone menus are not reproduced.
* The game uses a separate expedition scene, custom touch controls and explicit attempt settlement. Secondary goals award credit independently of the cash thresholds. Totems commit at settlement. Upgrades commit when bought. No automatic transfer of Classic currency, settings or items occurs.
* Standalone saves use `shiny-expedition-v1` in local storage and a one-trip session snapshot when leaving Classic. The Playables host uses the `expedition` field alongside Classic progress. The [save codec](../src/platform/expeditionSave.ts) retains seed, clocks, ongoing actions, terrain, fog, tools, stock, actors, objectives and hazards. A failed load disables expedition writes. The combined host payload is limited to 500 KiB. Cloud tests use a mock SDK.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser -- expedition.spec.ts expedition-3d.spec.ts mode-menu.spec.ts youtube-playables.spec.ts
```

The [route test](../tests/levels/expedition.test.ts) checks all records and plays the 31 menu entries, including the two separate challenges. The planner can see through fog. It issues directional inputs, buys kits, closes supply menus, uses tools and waits for actions. It checks milestones, rescues, depth, return, totems, unlocks and save decoding. It does not prove three-star solutions, human difficulty or equivalence to a running MIDlet. [Unit tests](../tests/unit/expedition.test.ts) isolate interactions and deterministic restoration. [Browser tests](../tests/e2e/expedition.spec.ts) exercise a mining and banking trip, replay, mode switching, touch controls, reload, trading restrictions and host storage. Chrome touch emulation is the mobile check. Physical-device performance and the live Playables host remain unverified.
