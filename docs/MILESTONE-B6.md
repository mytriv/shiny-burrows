# B.6 — presentation implementation plan

2026-10-24. Authority: `MILESTONE-B6-REQUEST.md`. The approved cartoon screenshot is a style reference, never a source of shipped assets. Reviewed B.5 request/design, B design, overhaul specification, latest status, reference images and B.5 comparison gallery.

## Gaps and approach, before implementation

B.5 has broad outer desktop margins, a wide distant view of mostly concealed mine, thin-looking helmet, finely patterned dry clay, relatively flat nuggets and small symbolic platform controls. Fog feathering improved but its cardinal maximum still draws cross-shaped contours. The target has chunky saturated clay, broad soft highlights, a round orange helmet, expressive claws and large golden facets. Its entire omniscient composition is not appropriate for our concealed mine.

1. Capture production B.5 opening, same partially explored shaft and QA-only full-discovery state at390×844,844×390,1920×1080,1280×720 and768×1024. Record120-frame RAF samples, CPU submission, drawing buffer, calls/triangles and cache counts for each. The QA full-reveal fixture is never shipped.
2. Preserve all Core/content files, committed200ms walks/climbs and100ms falls, discovery, economy, collision, input adapters, compensated orthographic projection and resource/pixel caps. Replace resolution thresholds in `app/camera.ts` with bounded local tile coverage and quantized uniform zoom. Remove outer desktop margins in CSS. Smooth following uses the interpolated player, horizontal travel bias and descent lookahead; blocked mining cannot swing the camera merely because facing changes.
3. Restyle existing shared procedural geometry/materials: larger rounded clay bevel, broader low-frequency grain, saturated orange/terracotta with stone/compacted distinctions, bigger embedded faceted ore. Preserve exact32×32×22 outer bounds and square silhouettes. Polish mole proportions and articulated poses within20×26, without adding props or a pickaxe.
4. Refine the existing cached edge shader with smooth unions and rounded corner feathering over discovered cells only. No hidden meshes/effects, full-screen passes, new discovery or light systems. Polish existing DOM panels/buttons and original vector icons with≥44px targets.
5. Audit immediate Core events against interpolated sprite location. Prefer a small presentation queue to postpone landing/impact reactions until the visible step arrives, and emit collection feedback at the visible pose. Core rewards/hazard authority remain immediate. Keep pause/restart and reduced-motion behavior coherent.
6. Capture matching after scenes and animation sequences, inspect actual pixels, iterate weak results. Add targeted camera/presentation/resize regressions; run unchanged full unit/type/lint/build/browser gates. Compare identical opening/partial/full states separately. Historical SwiftShader failures remain documented and do not establish hardware performance. No Milestone C systems.

Modules preserved: `core/**`, `content/**`, `BrowserInput`, controller, Phaser3.90.0/Three0.180.0, coordinates/projection, instancing/chunk architecture. Modules adjusted: camera, LevelScene presentation wiring, shared geometry, TerrainView, MoleView, ThreeWorld/Particles feedback and CSS/DOM icons. No dependency or engine changes; no gameplay systems removed.

## Delivery and actual gates

Implemented the bounded framing, full-viewport layout, rounded clay relief/materials, more prominent embedded gold, helmet/belly/recoil/collection polish, vector controls, smooth-union fog edges and presentation-only landing queue. Core/content/package lock remain unchanged. See the root implementation status for exact controls, architectural tradeoffs and limitations.

- 181 unit tests in21 files passed (2.09s);9 new focused presentation cases, unchanged one-cell envelope/grid and all gameplay regressions.
- Typecheck/lint passed; production build44 modules,6.28s; JS2,028.80kB /484.47kB gzip, CSS12.74kB /3.64kB gzip. Existing chunk advisory.
- 53 production Chromium tests passed (5.4m), exit0;8 new responsive/camera/landing tests. All original tests and startup performance limits preserved.
- Subsequent pixel inspection found the old isolated boulder fixture's fixed origin cropped the rock. Reframed only its QA camera and strengthened its test with full-cell on-screen assertions for warning/fall/impact/rest. Focused rerun1passed (5.9s); corrected captures inspected; typecheck/lint passed again. Production sources/build unchanged by that correction.
- 15 matching before/after scene pairs across five viewports, checked for identical logical exploration focus; real RAF opening/partial/full profiles separately. `PERFORMANCE-B6.md` has actual figures; no startup-only60FPS claim.
- Reviewed actual rendered terrain, mole, embedded gold, fog, UI and animation frames. The look is closer and more readable, but remains simpler procedural low-poly art than the sculpted reference; no exact-match claim. Large-display pixel stepping under the preserved buffer cap, physical-device and non-Chromium verification remain limitations. Concealed space stays dark by design.

Evidence: `screenshots/milestone-b6/comparison.html`, `animations.html`, raw before/after metrics and retained browser/startup receipts. `scripts/capture-b6.mjs` captures the current production build; obtain the baseline from commit4478c05 sources/build (the local ignored preservation folder was used here). Its real-time route avoids mocked RAF measurements. `scripts/report-b6.mjs` verifies comparable states and produces the gallery and performance report. Initial clock-based samples were discarded; early oversized mole variants were corrected to pass original geometry checks. No C systems or publication of this local milestone yet.
