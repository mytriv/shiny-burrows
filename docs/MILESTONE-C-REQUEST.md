# SHINY BURROWS — MILESTONE C
## Bonanza-Inspired Environmental Hazards, Rock Physics & Mining Tools

You are a senior gameplay engineer and game designer working on Shiny Burrows.

Implement Milestone C directly in the existing project.

The primary gameplay inspiration is California Gold Rush: Bonanza!, but this is an original adaptation for a modern HTML5 casual mining game targeting YouTube Playables.

**Our objective is to introduce meaningful environmental risk, strategic excavation, recoverable hazards, mining supports, explosives and carefully designed environmental puzzles.**

Do not stop after research or planning.

## 0. Current project baseline

Milestone B.6 has been reported as technically complete:

- 181 unit tests passing.
- 53 production browser tests passing.
- Strict typecheck, lint and production build passing.
- Existing camera, stylized 2.5D presentation and fog rendering stabilized.
- Three authored campaign mines remain playable.
- Core remains deterministic and independent of rendering.

Inspect the current source and these documents:

- `docs/SDD-OVERHAUL.md`
- `docs/OVERHAUL-PLAN.md`
- `docs/bonanza-reverse-engineering.md`
- `docs/bonanza-mechanics-inventory.md`
- `docs/MILESTONE-B5.md`
- `docs/MILESTONE-B6.md`
- `docs/PERFORMANCE-B6.md`
- Latest `IMPLEMENTATION_STATUS.md`

The Bonanza reverse-engineering report distinguishes confirmed mechanics from inferred or unverified behavior. Respect those distinctions.

Do not invent original Bonanza mechanics and label them confirmed.

## 1. Preserve the current gameplay foundation

These rules are mandatory:

- Exact 32×32 logical square grid.
- Mole fits within one grid cell.
- Grid-based movement, 200ms per walking/climbing step.
- Grid-based falling, 100ms per falling step.
- Fixed-step 60Hz Core simulation.
- Digging only Left, Right and Down.
- Up only climbs connected existing ladders.
- Automatic contact mining.
- Normal dirt requires exactly 2 hits.
- Gold-bearing terrain requires its established extra hit.
- Harder terrain uses existing upgrade formulas.
- Partially damaged soil regenerates after the established idle interval.
- Ladder grip remains stable while mining sideways.
- Only valid actual downward cell transitions generate ladders.
- Horizontal movement and mining never generate adjacent ladders.
- Existing one-way platforms and separate purchase/placement system remain.
- Existing Fog of War and deposit rewards are preserved.

Do not rewrite the movement system or switch to continuous physics.

Do not rewrite the renderer, modify the approved character or change game engines.

## 2. Falling boulders — production integration

The existing Core already has deterministic falling-rock and fragile-cascade mechanics.

Audit and extend these existing systems rather than creating new physics.

### Boulder rules

- A boulder occupies exactly one logical cell.
- Boulder art is round while its gameplay collision footprint remains cell-aligned.
- A supported boulder must remain stationary.
- Excavating its supporting terrain can trigger a fall.
- A falling boulder descends using the existing 6-tick cell traversal.
- Preserve the existing warning phase, currently 12 ticks.
- Prevent horizontal sliding or diagonal falls unless explicitly required by a verified design rule.
- Boulders collide with terrain, other boulders and the player.
- Stacking and chained falling use deterministic resolution.
- No clipping, overlap or duplicate impact events.
- Falling boulders must not incorrectly destroy gold-bearing terrain or erase rewards.

### Danger readability

Players must have a fair opportunity to recognize dangerous situations.

Use:
- Clearly identifiable round boulders
- Subtle warning wobble
- Brief falling anticipation
- Visible impact feedback
- Distinct audio warning
- Small dust/debris effects

No supernatural effects.

### Death and recovery

- A valid boulder impact may kill the mole.
- The failure must be understandable.
- Existing restart behavior remains reliable.
- Do not create invisible or unavoidable hazards in introductory levels.
- Restart clears transient hazard state and visual effects.

Important: B.5 commits destination occupancy before the visual movement animation finishes.

Audit falling-rock collisions against this behavior. Prevent visible contradictions where the mole appears safe but is killed by a boulder apparently one cell away.

Prefer safe event-presentation coordination, but correct Core behavior if an actual gameplay defect is identified.

Add temporal collision tests, not only final-state assertions.

## 3. Unstable terrain and collapses

Introduce a minimal original system of unstable ground inspired by Bonanza's risk/reward design.

First inspect the existing fragile tile mechanics.

Reuse existing logic where possible.

### Terrain categories

Preserve the current:
- Ordinary soil
- Compacted soil
- Gravel/stone
- Hard rock
- Bedrock
- Gold-bearing variants

Add a distinct unstable/fragile support behavior only where it creates meaningful strategic gameplay.

Do not introduce many visually similar terrain categories with unclear rules.

### Collapse design

- Certain authored support tiles can hold boulders or fragile structures.
- Removing a support can trigger a deterministic collapse.
- Collapse behavior must be fully grid-aligned.
- Multiple affected objects resolve in stable, documented order.
- Triggered collapse cannot generate infinite loops.
- Collectible gold cannot disappear without an explicitly designed and testable rule.
- No hazards should spontaneously trigger because of renderer timing.
- Fog must conceal undiscovered hazardous terrain correctly.

Prefer understandable, local collapse chains over simulated destruction of the entire map.

Create tests for:
- Single-support failure
- Multiple stacked boulders
- Adjacent fragile cells
- Chain reaction
- Blocking terrain
- Bedrock
- Protected cells
- Player collision
- Restart/reset
- Deterministic replay

## 4. Mining supports

Introduce a functional support structure that players can place strategically.

### Gameplay concept

A support stabilizes a specific nearby cell or supported structure.

The player should be able to choose between:

- Digging carefully
- Building a support
- Taking a risk
- Using an explosive to open another route

### Rules

- Supports align to the existing grid.
- Their placement and protection effects must be explicit and visible.
- Valid placement is checked by Core.
- Invalid placement never consumes resources.
- Support effects are deterministic.
- Supports must have an understandable limitation.
- Supports cannot overlap solid terrain, treasure, occupied boulder cells or invalid structures.
- A support must not obstruct ladders or the mole unexpectedly.
- Interactions with falling boulders are defined and tested.

Implement supports as a separate tool from the existing one-cell platforms.

Do not repurpose platform kits silently.

### Economy

Use a clearly defined finite inventory and purchase cost.

The initial cost should be a configurable balance value, not a hardcoded magic number.

Do not introduce premium currency.

Avoid making supports mandatory in the early campaign without ensuring enough accessible resources.

## 5. Explosives

Introduce a simple original explosive mining tool.

This is a gameplay mechanic, not a realistic simulation.

### Required functionality

- Limited inventory.
- Clear purchase or acquisition rules.
- Explicit deployment action.
- Grid-aligned blast area.
- Short visible warning or fuse.
- Deterministic resolution.
- Clear interactions with soil, hard terrain, supports, gold and boulders.
- No duplicate loot rewards.
- No remote excavation outside the authored blast radius.
- No arbitrary explosion propagation.

### Safety and predictability

The player must understand the blast before confirming placement.

Show a preview of the affected area.

A blast may release boulders or create a risky route, but should not unpredictably destroy the entire level.

Choose a compact, configurable blast radius and balance it through gameplay tests.

### Gold and terrain

Specify whether explosions:

- Collect exposed gold
- Preserve buried deposits
- Destroy deposits
- Trigger normal terrain rewards

Prefer preserving valuable deposits and granting rewards exactly once whenever the terrain is validly destroyed.

All behavior must share the existing authoritative terrain/reward system.

## 6. Tool input and mobile UI

Do not sacrifice simple movement controls to add tools.

Existing controls remain:
- Left and Right: move or mine
- Down: descend or mine
- Up: climb
- B: buy platform
- E: place platform

Introduce a contextual equipment selection UI for:
- Platforms
- Supports
- Explosives

### Mobile requirements

- Clear selected tool
- Clear inventory count
- Clear placement preview
- Clear invalid-placement feedback
- Touch targets at least 44 CSS pixels
- No overlapping gameplay movement buttons
- No unnecessary extra permanent HUD rows
- Work in portrait and landscape
- Preserve simultaneous multitouch movement

New keyboard shortcuts should be intuitive and use `KeyboardEvent.code` so alternate keyboard layouts continue working.

Avoid modal dialogs during active hazards.

## 7. Story Mode level integration

The three existing levels must become progressively more interesting without losing their current identity.

### First Burrow — introduction

Introduce one simple, safe rock-support puzzle.

The player learns:

1. A boulder is dangerous when unsupported.
2. Mining can release it.
3. A safe alternative route exists.

Do not require purchasing a support or explosive.

Retain an accessible free completion route.

### Amber Hollow — intermediate challenge

Introduce:

- Multiple unstable terrain interactions
- A meaningful support-placement opportunity
- Valuable optional gold behind a hazardous route
- A safe longer alternative

The player should see why spending resources can be worthwhile.

### Golden Depths — combined mechanics

Introduce:

- Chain reactions
- Supports
- At least one optional explosive shortcut
- Richer gold deposits
- A meaningful risk/reward decision

Do not make the explosive mandatory for completion.

### Level validation

For every modified level:

- Ensure it remains completable at claw power 1, 2 and 3.
- Preserve sufficient gold to satisfy the objective.
- Verify at least one legal completion route without optional purchases.
- Verify intended paid/shortcut routes.
- Avoid softlocks.
- Avoid irreversible loss of mandatory rewards.
- Ensure all required ladders remain usable.
- Ensure hazards are visible before they become relevant.
- Confirm failure and restart work correctly.

Avoid placing hazards randomly just to increase difficulty.

## 8. Hazard visualization

Keep the approved B.6 stylized cartoon aesthetic.

- Round purple/gray boulders
- Warm orange clay terrain
- Easily distinguished fragile soil
- Chunky wooden supports
- Compact recognizable explosives
- Clear warning and impact animation
- Restrained dust and debris
- Readable visual hierarchy

All gameplay objects must fit their logical cell footprints.

Maintain:
- Soft rounded geometry
- Consistent 2.5D projection
- Square terrain grid
- Existing camera and fog behavior
- Original character art
- No dynamic lighting explosion
- No heavy postprocessing

Visual effects must never reveal undiscovered objects through Fog of War.

## 9. Architecture

Keep the deterministic TypeScript Core authoritative.

Suggested separation:

- `core/boulders.ts` — falling boulders and collisions
- `core/collapse.ts` — instability and support-loss resolution
- `core/supports.ts` — support placement/protection
- `core/explosives.ts` — explosive deployment and blast resolution
- `core/simulation.ts` — deterministic ordering
- Presentation modules — visuals, sounds and UI only

These are suggested boundaries, not mandatory filenames.

Integrate with the existing state model, reward logic and update order.

Use serializable state and stable IDs.

Do not introduce:
- Another physics engine
- A second game loop
- Renderer-authoritative collision
- Nondeterministic physics
- Unnecessary runtime dependencies
- Remote services

Ensure events emitted during chained interactions have stable chronological ordering.

## 10. Test strategy

Implement deterministic unit tests for all new systems.

Required integration cases:

1. Digging below a boulder starts its warning/fall sequence.
2. Boulder remains supported when terrain is intact.
3. Multiple boulders form a deterministic chain.
4. Fragile terrain breaks according to defined rules.
5. Bedrock and protected terrain stop appropriate interactions.
6. Supports prevent the intended collapse.
7. Removing or destroying supports updates future hazard behavior.
8. Explosions affect only valid radius cells.
9. Explosions never award the same deposit twice.
10. Hidden hazards stay hidden until discovered.
11. Hazard-triggered player death is consistent with visual movement.
12. Restart restores rocks, supports, terrain and explosives correctly.
13. Invalid tool placement cannot consume money or inventory.
14. Existing ladders are not generated by horizontal tool actions.
15. Mining sideways from a ladder does not cause falling.
16. All three Story levels remain solvable at every claw tier.
17. Keyboard, mouse and multitouch work correctly.
18. Different rendering frame rates produce identical Core outcomes.
19. Pause freezes active hazard timers.
20. Repeated restarts do not leak renderer resources.

Use browser tests with real inputs for at least one complete hazard-and-recovery scenario per level.

## 11. Performance requirements

Milestone B.6 performance budgets remain in place:

- Median frame interval below 34ms in the existing production gate.
- Draw calls within the existing 90-call budget.
- Triangle count within the existing 150k budget.
- DPR ceiling 1.5.
- Drawing buffer cap 400k pixels.
- Preserve existing memory and particle limits.

Do not weaken benchmarks.

Profile:
- Initial stage
- Partially explored stage
- Fully exposed stage
- Multiple simultaneous boulders
- An explosion and collapse chain
- Repeated restart/resource reuse

Do not claim universal 60FPS without physical-device verification.

If new visual effects cause significant frame-time regressions, simplify the implementation while preserving gameplay clarity.

## 12. Milestone implementation order

Implement in the following sequence:

### C1 — Existing boulder integration

Audit and improve the current rock mechanics. Add actual gameplay hazards to the first level, tests and visible warnings.

### C2 — Instability and collapse

Implement/reuse fragile terrain and deterministic chained support loss.

### C3 — Mining supports

Implement placement rules, inventory, economy, protection and visual feedback.

### C4 — Explosives

Implement the blast area, preview, inventory, interaction rules and visual effects.

### C5 — Campaign integration

Rework the three existing mines into deliberate environmental challenges.

### C6 — Final validation

Run complete regression, performance and browser suites. Inspect visual captures and verify gameplay routes.

Each stage must remain testable and buildable.

Do not postpone all integration testing until the last stage.

## 13. Acceptance criteria

Milestone C is complete when:

- Boulders appear in actual Story Mode gameplay.
- Losing support triggers deterministic falling.
- Chained environmental interactions work.
- Supports have meaningful and observable effects.
- Explosives have predictable gameplay outcomes.
- Optional tools create genuine route choices.
- Players can understand why hazards activate.
- No false or unfair visual collisions occur.
- No unintended ladder generation occurs.
- All levels remain completable.
- All new functional tests pass.
- Existing movement, fog, economy and rendering systems remain stable.
- Typecheck, lint and production build pass.
- Full browser regression suite passes.
- Performance limitations are documented accurately.

Do not claim YouTube Playables certification, Endless Mode, campaign expansion beyond these mines, cloud saves or persistent account progression.

## 14. Deliverables

Provide:

1. Implemented source changes.
2. Hazard and collapse systems.
3. Support and explosive tools.
4. Updated Story Mode level layouts.
5. Updated HUD and equipment selection.
6. Deterministic tests.
7. Browser integration tests.
8. Real gameplay screenshots demonstrating each mechanic.
9. Before/after performance comparison.
10. Updated implementation status.
11. Known limitations and remaining work.

**Start with C1 and continue through C6, implementing the actual milestone. Do not stop at a documentation-only roadmap.**