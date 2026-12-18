# Shiny Burrows

Choose **Expedition** and press **Play** to enter the 3D mines. **Burrows** is locked while in development. Lantern Hollow is now the animated Three.js menu backdrop. [Controls and game rules](docs/EXPEDITION.md)

Both ?expedition and the legacy ?expedition=3d route open the same game and save. ?classic returns to the menu. The production build excludes Classic, the 2D Expedition renderer, sprite sheets and the standalone demo.

Run npm run build for the Playables bundle. For standalone testing, follow it with node scripts/build-mobile.mjs and npm run preview. The Pages build also includes the installable app at /mobile/. The menu works with touch, mouse and arrow keys. Use npm run test:browser after building. Historical Classic browser tests live under tests/legacy-classic.

[Play Shiny Burrows](https://mytriv.github.io/shiny-burrows/) · [Deployment](docs/GITHUB-PAGES.md)

## Archived Classic development notes

Current authority: [Milestone C hazards and tools](docs/MILESTONE-C-REQUEST.md), preserving [B.6 presentation](docs/MILESTONE-B6.md), [B.5 controls](docs/MILESTONE-B5-REQUEST.md) and [B discovery](docs/MILESTONE-B-REQUEST.md). Rules and migration decisions: [MILESTONE-C](docs/MILESTONE-C.md). C is implemented locally; publishing it is a separate step. D–G remain deferred. Actual validation and limitations are in [implementation status](IMPLEMENTATION_STATUS.md).

A small family-friendly excavation adventure. Step between square cells, auto-dig left, right and down, return on automatic ladders, collect gold and buy claw upgrades between three handcrafted mines. Independent deterministic TypeScript Core; Three.js 0.180.0 renders an orthographic volumetric world, Phaser 3.90.0 runs lifecycle/timing, and DOM controls handle input/UI. No jump, energy, precision aiming, enemies or crafting. A WebGL 2 browser is required.

B.6 follows `StyleReference2.png`: warm sculpted square earth, gold partially embedded in a shallow soil pocket, lavender square stone, separate round faceted boulders, a helmeted mole and copper/red tactile UI. Block depth is 22px with a compensated 20° camera; cells remain 32×32 and the mole remains within 20×26. The background is dark and simple, without unrelated environmental props. C's wooden arches are functional mining supports. Runtime art is original procedural geometry/textures; natural claws and real gameplay values are preserved.

All three Story mines now contain deliberate optional rock puzzles: First Burrow has a visible teaching rock and free shaft; Amber Hollow adds fragile stacks, a useful brace and a longer ladder approach; Golden Depths combines a local cascade with an optional charged shortcut. Original main routes and quotas still solve at every claw tier without purchases. Supports cost6 gold. Charges cost10, use a120-tick fuse and affect a five-cell cross. Blasts preserve buried gold/bedrock and do not directly hurt the mole; falling rocks remain dangerous. Arches are passable, require a floor, and brace one cell/its ceiling. Kits are attempt-scoped; restart restores entry money and clears tools/hazards.

## Play locally without installing Node on this workstation

The Codex bundled runtime and installed project dependencies are already available:

```powershell
cd E:\LightPathfinder\shiny-burrows
& "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" node_modules/vite/bin/vite.js preview --host 127.0.0.1
```

Open the local address printed by Vite (usually http://127.0.0.1:4173). Keep the terminal running. The production build includes all assets; it requires an HTTP server rather than double-clicking index.html. On another machine, a static host can serve the entire dist directory; players only need a browser.

For development on another workstation: Node 22.12+ with npm, then npm ci and npm run dev. Package pins and lockfile are preserved.

## Controls

- **Q / G / F** selects equipment / buys the selected kit / deploys it. The non-modal equipment palette also works while another touch pointer moves. The contextual buttons show the selected kit, inventory, real price and placement preview. **B / E** always buy/place platforms, regardless of selection.
- Tap physical **A/D or Left/Right** for one adjacent cell; hold to repeat at 200ms per cell. Empty reachable cells move; solid neighbors are mined while the mole stays in its cell. Release queues no extra step; the already committed step finishes smoothly.
- Hold **S or Down** to dig the floor or descend a ladder one cell at a time. Authored shafts are runged before play, and a newly opened vertical hole receives a connected ladder run immediately. Walking stops at unsupported gaps; the mole never passively falls. Down on a one-way platform is a deliberate ladder step and uses the climb animation. No separate Dig key/button.
- Hold **W or Up** to climb existing ladders. Up never digs or creates a ladder.
- Vertical holes are laddered as soon as they open, including authored shafts and cells dug below the mole. Descending extends an active shaft one cell at a time. Side mining adds a rung only when it opens unsupported air; supported horizontal tunnels remain rung-free. Hold Up/Down to climb; release to stay exactly in place. Grip persists during blocked horizontal mining and supported sidesteps. Upward movement never excavates or adds rungs.
- **B / Buy**: 5 coins for one platform. **E / Platform**: place one adjacent to the facing bank at foot level. Hold Down to descend manually through platform cells one ladder-connected cell at a time.
- **Esc / Pause**, **R / Restart**. Physical key codes work regardless of the character produced by the active language layout.
- **♪** toggles the short synthesized sound effects in standalone play. Inside YouTube, the host audio setting remains the master mute; the Options dialog offers a separate sound-effects switch. Audio starts only after keyboard/pointer interaction; reduced-motion preference limits particles and animation.
- **⚙ Settings and help** shows controls and pauses the mine. Back to mine / Escape restores its previous play/pause state. The progress bar is the actual level gold goal, not XP or energy.
- Mouse/touch: hold one of the **four direction buttons**. Buy and Platform remain separate. Simultaneous touch pointers are supported. J/X/Space no longer perform gameplay mining.

Gold contributes to both level goal and spendable wallet once. Platform purchases do not reduce goal progress. Reach the green exit with enough gold to finish. The surface station shows Claw power 2 for 8 coins and power 3 for 20 coins. Next mine carries wallet and upgrades; upgrades are optional. Only finished mines commit income. Restart discards the current attempt's income/purchases, preventing retry farming. In a YouTube Playables session, campaign progress uses the Playables cloud save; standalone browser play remains session-only. Internal versioned pickaxe field names remain unchanged for compatibility.

## Validation

Use npm test, npm run typecheck, npm run lint, npm run build and npm run test:browser. Alternatively run the local CLI files with the bundled Node executable:

```text
node node_modules/vitest/vitest.mjs run
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js src tests
node node_modules/vite/bin/vite.js build
node node_modules/@playwright/test/cli.js test
```

Browser tests serve production output on port 4187, leaving ordinary preview port 4173 available. Build first. Chromium must be available to Playwright. Tests use real input with read-only inspection datasets; they never inject gameplay state. Generated screenshots go to test-results. Core rules, automatic ladders, platforms, campaign and retries are tested headlessly. ESLint restricts engine, DOM, clock, network and random dependencies in Core.

Visual specification: docs/SDD-v0.5.md; pre-code plan and preserved mechanics: docs/MIGRATION-v0.5.md. Controls/mining baseline: docs/SDD-V3-G.md plus subsequent user corrections in docs/DECISIONS-V3-G.md. Actual gates, screenshots, temporal samples and remaining limitations: IMPLEMENTATION_STATUS.md. Prior presentation is archived under archive/v0.5-migration. Original geometry, icons, audio and dependency notices: ASSET_LICENSES.md. No external assets load during play.

Milestone B: unexplored cells stay concealed until movement or excavation exposes them through nearby open tunnels. Discoveries persist until restart. Embedded flecks in warm soil hint at real nearby deposits; larger visible deposits carry more gold. There is no backpack or cash-out trip.

B.5's one-cell occupancy remains, with200ms walking/climbing and100ms falling steps. C uses shared deterministic temporal envelopes for moving-rock contact, without changing these movement rules. There are no fractional resting cells or air steering. Up climbs connected rungs/bank connectors only. An explicit drop pressed during a step is buffered once to the boundary; pause clears it and freezes hazard fuses. Fog remains grid-authoritative with cached visual feathering. B.6 character/camera, render caps and original graphics remain. See [C evidence](docs/screenshots/milestone-c/comparison.html) and [performance](docs/PERFORMANCE-C.md) for actual measurements and limitations; no universal60FPS or certification claim.
