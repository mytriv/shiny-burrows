# SHINY BURROWS — MILESTONE B.6
## Visual Identity, Camera Framing & Gameplay Feel Polish

You are continuing the existing Shiny Burrows project after the successfully tested Milestone B.5.

The user has personally tested B.5 and confirms the current grid-based movement and controls feel correct.

**Your task is to substantially improve the actual in-game visual presentation to match the approved cartoon mobile-game reference, without rewriting working gameplay systems.**

This is an implementation milestone, not a documentation-only task.

## 0. Sources of truth

Read:
- `docs/MILESTONE-B5-REQUEST.md`
- `docs/MILESTONE-B5.md`
- `docs/MILESTONE-B.md`
- `docs/SDD-OVERHAUL.md`
- Latest implementation status
- Existing visual reference images in the project
- `docs/screenshots/milestone-b5/comparison.html`

Use the user's three previously supplied screenshots as the visual brief:

**Reference 1 — TARGET:** Vibrant, polished cartoon mining game with large rounded soil blocks, oversized shiny gold nuggets, cute mole, strong visual depth and chunky casual-mobile interface.

**Reference 2 — PREVIOUS GAME:** Actual Shiny Burrows screenshot, showing excessive empty background, relatively tiny gameplay objects and restrained materials.

**Reference 3 — FOG ISSUE:** Initial exploration screenshot with harsh square-shaped visibility boundaries.

The approved reference is the primary target for visual appearance. Preserve its design language, not its exact composition, gameplay layout or proprietary assets.

Do not copy third-party game assets.

## 1. Camera and gameplay scale — highest priority

The current desktop presentation places a relatively small game scene inside a large dark surrounding area.

This wastes useful screen space and makes the mole, terrain, gold and controls difficult to appreciate.

### Requirements

- Increase the effective visual scale of the underground gameplay.
- Make the mole and individual blocks immediately recognizable.
- Reduce unnecessary empty margins around the game.
- Preserve a stable, readable HUD and controls.
- Support portrait, landscape and desktop layouts.
- Keep the same exact logical square grid.
- Preserve the existing compensated orthographic projection.
- Keep world geometry and collision unchanged.
- Avoid fractional visual distortion.

### Camera behavior

Use a responsive camera framing system:

- Prioritize useful nearby gameplay rather than fitting the entire mine.
- Keep the mole within a comfortable viewing area.
- Provide slightly more visibility in the direction of movement and descent.
- Use smooth, restrained camera following.
- Do not expose hidden terrain through camera movement.
- Do not zoom in so far that the player cannot anticipate nearby hazards.
- Avoid camera jumps at movement boundaries, ladder transitions and falls.
- Keep the camera stable during mining animations.

Introduce bounded configuration for zoom and view coverage rather than hardcoding a single desktop resolution.

Test at 390×844, 844×390, 1920×1080 and representative intermediate layouts.

**Acceptance:** The playable area is visually prominent. Empty margins are minimized without clipping HUD, controls or essential nearby terrain.

## 2. Stronger stylized 3D cartoon terrain

The terrain must look closer to a polished casual mobile game rather than a technical or dry prototype.

### Geometry

- Keep every terrain cell exactly 32×32 logical units.
- Use larger, softer, rounded beveled block shapes.
- Preserve square silhouettes and perfect grid alignment.
- Strengthen visible depth without shifting the collision footprint.
- Make blocks feel like chunky sculpted clay.
- Prefer large readable shapes over many tiny surface details.
- Maintain clean gaps and shadows between neighboring blocks.

### Materials

- Warm saturated terracotta and orange soil.
- Soft highlights with clear form-defining shading.
- Subtle cavity shadows and contact shading.
- Distinct materials for compacted soil, gravel, stone and bedrock.
- Controlled variation without noisy procedural patterns.
- Readable damage cracks and regeneration states.

The final result should have more visual mass, roundedness and saturation than B.5.

Do not add decorative lanterns, magical crystals, plants or unrelated props.

## 3. Mole character polish

Make the mole more expressive and appealing while preserving its established character identity.

Character features:
- Soft rounded brown body
- Pink nose
- Tiny ears
- Large expressive eyes
- Clear facial expression
- Large digging paws and claws
- Orange mining helmet with a headlamp
- No pickaxe

### Animation improvements

- Clear anticipation before digging
- Strong visible claw impact
- Small recoil and recovery
- Expressive movement between cells
- Natural ladder-climbing animation
- Readable falling and landing poses
- Satisfying but subtle gold-collection reaction

All animated poses must remain within the approved one-cell character envelope.

Do not make the character occupy two or more logical cells to increase its apparent size.

Improve visibility primarily through camera scale and character proportions within its existing cell.

## 4. Gold and reward presentation

Gold should be one of the most appealing elements of the screen.

- Increase the visual prominence of revealed gold deposits.
- Use large faceted golden nuggets.
- Preserve complete soil blocks around embedded gold.
- Different value tiers should look increasingly rewarding.
- Use warm highlights and bright material contrast.
- Add short, restrained collection particles and feedback.
- Preserve one-time rewards and existing deposit IDs.
- No floating, empty or hollow gold tiles.
- Never reveal undiscovered deposits through visual effects.

Avoid expensive per-deposit dynamic lights or full-screen bloom.

## 5. Chunkier and more polished UI

Move the interface much closer to the original casual mobile art reference.

### Desired style

- Chunky rounded panels
- Strong beveled borders
- Warm glossy highlights
- Readable cream-colored typography
- Soft but distinct shadows
- Large recognizable direction icons
- Attractive gold and tool icons
- Consistent material treatment across controls

### Layout

- Keep movement controls grouped clearly.
- Keep equipment/actions distinct.
- Preserve accessible touch targets of at least 44 CSS pixels.
- Increase icon clarity without unnecessarily enlarging the total UI area.
- Use screen space efficiently.
- Preserve all functional status indicators.

No fake currencies, XP, backpacks, shop buttons or non-functional controls.

UI must remain suitable for touch, mouse and keyboard.

## 6. Final fog-of-war polish

Milestone B.5 already introduced shader-based softened fog transitions. Improve this existing implementation instead of replacing it.

### Goals

- Make irregular explored boundaries feel organically soft.
- Reduce visible staircase-like contours.
- Provide smooth feathering around revealed terrain.
- Avoid exposing undiscovered gold, hazards or map features.
- Keep the area surrounding the mole immediately readable.
- Preserve deterministic grid-based discovery.

### Engineering

- Reuse the existing edge shader and masks.
- Avoid a full-screen postprocessing pipeline.
- Keep the renderer batched and chunk-cached.
- No per-frame visibility geometry rebuilds.
- No gameplay changes to discovery radius or fog state.

The logical world stays exactly square-grid based even when the visual fog edges are rounded.

## 7. Animation and logical timing

B.5 uses committed destination-cell occupancy with smooth visual interpolation.

The user has tested this and is satisfied with the controls.

Do not change this movement architecture without finding a concrete defect.

However, audit gameplay feedback timing:

- Gold collection animation
- Digging impact particles
- Breaking terrain
- Ladder transition animation
- Boulder collisions and player damage
- Falling/landing feedback
- Camera tracking

Make sure visual effects are not noticeably detached from the sprite's visible location.

For any true visual/gameplay mismatch, prefer solving event presentation and timing first rather than rewriting grid occupancy rules.

Preserve:
- 200ms committed movement steps
- 100ms falling steps
- Three-direction digging
- Climb-only Up
- Two-hit normal dirt
- Existing ladder grip fixes
- Deterministic Core state
- Existing platform economy

## 8. Performance requirements

The user reports smooth 60 FPS on the real desktop PC, including fully exposed maps.

Older SwiftShader software-rendering instability must remain documented, but should not block this visual polish milestone by itself.

Preserve:
- Existing pixel and drawing-buffer limits unless there is measured justification to change them.
- Instanced meshes and chunk culling.
- Geometry/material reuse.
- No unnecessary draw calls.
- No dynamic lighting explosion.
- No heavy postprocessing.
- No renderer resource leaks.

Compare performance before and after using identical scene states, resolutions and visibility conditions.

Report separately:
- Opening scene
- Partially explored mine
- Fully explored mine

Never claim a full-world 60 FPS guarantee solely from startup measurements.

## 9. Visual acceptance process

This milestone must be judged visually, not merely by tests.

Before implementation:
1. Capture the current B.5 baseline.
2. Review the approved cartoon reference.
3. Identify the major visual gaps by category.
4. Establish a concise implementation plan.

Implement changes incrementally.

After implementation:
1. Capture matching before/after scenes.
2. Compare at the same viewport and equivalent camera focus.
3. Inspect terrain, mole, gold, fog and UI.
4. Inspect animation sequences, not just idle screenshots.
5. Verify the world is substantially more cartoonish and readable.
6. Correct visually weak results before claiming completion.

Do not declare the art successfully matched merely because automated geometry tests pass.

If a visual mismatch remains, report it explicitly.

## 10. Regression protection

Run:
- Full unit suite
- Typecheck
- Lint
- Production build
- Full browser suite

Keep existing tests covering:
- Exact square grid
- One-cell character
- Cell traversal and held repeat
- Ladder grip and sideways mining
- No unintended ladder generation
- Fog concealment and reveal
- Embedded gold
- Hard-block damage and regeneration
- Falling boulders and platforms
- All three authored story maps
- Keyboard, mouse and touch input
- Deterministic simulation

Test responsive layouts and dynamic resizing.

Do not weaken tests or delete coverage simply to make the new presentation pass.

## 11. Scope boundaries

Do not implement Milestone C yet.

Specifically defer:
- Explosives
- Mining supports
- New environmental hazards
- Story campaign expansion
- Endless Mode generation
- New economy systems
- YouTube SDK and cloud saves

This milestone is for visual identity, camera framing, fog aesthetics and feedback synchronization.

## 12. Deliverables

Provide:
1. Actual implemented source changes
2. Improved responsive camera and framing
3. More cartoonish terrain and character
4. More rewarding gold visuals
5. Updated UI and controls styling
6. Refined fog edges
7. Animation and feedback polish
8. Before/after screenshots and comparisons
9. Regression and performance results
10. Updated implementation status

**Start implementing Milestone B.6 immediately. Do not stop after analysis or writing documents.**