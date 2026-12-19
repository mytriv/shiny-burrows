# Expedition audio, feedback and mine variations

## Sound

The music and effects are original Web Audio synthesis. See [the asset notes](../ASSET_LICENSES.md). A gesture unlocks the audio context. The surface score plays in the menu, on the region map and above ground. At row 4 the melody switches to slower cave bells. Panels lower the music level. The audio clock schedules short phrases independently of simulation frames.

Music and effects have separate gain controls, initially 45% and 75%. Sound effects can be switched off independently. YouTube controls master mute in hosted play and the effect volume can still be set to zero. A host pause suspends the context. Standalone pages suspend it when hidden. The standalone game stores settings locally. The Playables build saves them with the campaign when the SDK is available.

## Visual feedback

The scene compares action state immediately before and after each fixed step. This catches a completed dig even when a held direction starts a new action in that step. The effects canvas draws up to 18 concurrent bursts in world coordinates. Events from another run, expired events and origins in fog are excluded from rendering. Effects use simulation ticks and leave the simulation random number stream untouched.

Dust & sparkles controls the bursts and victory confetti. Extra animations gates these effects, HUD highlights, panel transitions and the existing optional motion. It defaults off when the device requests reduced motion. Fracture marks, active fuse indicators and other gameplay information remain visible.

## Campaign design

See the [new mine atlas](campaign-atlas.html), [three-star results](expedition-stars.md) and [balance comparison](campaign-balance.md). The release contains 31 mines. The remaining 11 archive records are test fixtures and have no campaign routes.

Acorn Hollow has a hand-drawn tile plan. The other mines use two or three authored sets of horizontal waypoints. The generator connects these into descending branches, places rescue chambers and relics, grades deposits by depth and builds strata, volcanic pockets, ice and walls around them. Explosives Workshop gates its entrances with blast walls. Root Cellar starts underground and Frost Carnival has staggered shelves. Seeds are frozen at build time. The game does not randomize the terrain for each attempt.

The generator uses numeric rules and aggregate material budgets from the previous campaign. It takes no previous tile maps, paths, positions, collision zones or visibility rectangles as input. Mine IDs and dimensions are stable so a saved attempt can continue with its stored grid and remaining crew. Retrying or starting another mine uses the new design. The first mine's hints describe the new eastern shaft.

Run `node scripts/expedition.mjs` to rebuild from the design, balance and seed files. Add `--check` to verify without writing. Run `node scripts/campaign-atlas.mjs` to regenerate the atlas and `node scripts/probe-stars.mjs` to verify the recorded solutions and equipment purchases. After a production build, `node scripts/audit-campaign.mjs --stars` exercises result screens, exit and replay in Chrome using surface saves from those solutions.
