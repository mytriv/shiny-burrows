# YouTube Playables readiness plan

**Prepared:** 2026-12-12, before implementation. This is a local engineering plan, not a certification claim.

## Platform decision

Keep the current Three.js WebGL renderer. YouTube Playables supports standard WebGL and Canvas games, and Three.js already renders Shiny Burrows' dimensional 2.5D terrain and character. A renderer swap would not improve Playables compatibility and would risk the current art, camera, geometry tests and rendering behavior. Keep the pinned Phaser 3.90.0 development/lifecycle adapter for this pass; all game rules remain in the Phaser/DOM-independent TypeScript Core. No new runtime dependency is planned.

Keep all procedural graphics local. The only permitted external runtime script/API is Google's Playables SDK, loaded before the game module as required by the platform. No analytics, account service, third-party CDN assets, ads, external links or local-storage save path will be added.

## Preserve, replace and extend

| Area | Decision |
| --- | --- |
| `src/core/**` simulation, levels, deterministic mining and campaign rules | Preserve; add no browser, Phaser, Three.js or SDK imports. |
| Three.js `WorldRenderer`, geometry, camera and procedural mole | Preserve as the selected WebGL renderer; refine only user-facing readability. |
| Phaser `LevelScene` timing boundary and Vite/TypeScript/test infrastructure | Preserve; add host lifecycle and readiness integration around the existing fixed-step controller. |
| `BrowserInput` focus/visibility cleanup | Replace unconditional browser visibility pausing with local-only focus cleanup; in Playables use the required SDK pause/resume callbacks. Keep Escape handling without `preventDefault()`. |
| `GameAudio` local sound toggle | Retain only outside Playables. In Playables hide the redundant overall mute control and make YouTube audio state the authoritative master gate. |
| Current in-memory-only campaign | Extend with a compact, versioned cloud-save snapshot. Wait for successful `loadData()` before any `saveData()` call; never use another persistence mechanism in the host. |
| HUD/help and exit feedback | Clarify remaining gold, exit lock reason, platform placement conditions and tool choices; enlarge help text while preserving compact HUD layout. |
| Existing responsive layout | Preserve and expand validation across YouTube's published aspect-ratio examples, with resize state continuity and pointer/touch coverage. |

## Ordered work and gates

1. Implement a typed Playables host adapter, readiness ordering, cloud save migration, audio gate, pause/resume suspension and local no-op behavior. Gate: deterministic adapter/save tests; fake-host browser trace verifies SDK load, first-frame, cloud-load, game-ready and save ordering.
2. Fix playtest clarity issues without changing valid mining/economy rules. Gate: locked exit explains the exact gold deficit; help names a valid platform target; existing campaign solvers continue to show quota is collectible.
3. Validate responsiveness and interaction. Gate: all nine aspect-ratio examples currently listed in Google's design guidance render without overflow; current tick/player/campaign survive resize; mouse and multi-touch movement, equipment, settings, restart and pause remain reachable.
4. Run unit, typecheck, lint, production build and browser suites; measure bundle and output filenames. Record exact outcomes and remaining external certification requirements below.

## Acceptance boundary

Google currently describes developer access as early access and provides an interest form. The official Playables Test Suite, ingestion, physical YouTube Android/iOS apps, metadata/IARC steps, policy review and approval cannot be replaced by local tests. This work can prepare and locally validate an integration; only an authorized portal submission, official test-suite receipt and YouTube review can establish certification/publication.
