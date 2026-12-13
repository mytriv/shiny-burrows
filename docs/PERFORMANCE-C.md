# C — measured performance, 2026-10-25

Chromium/SwiftShader on this workstation; no forced GPU flags or changed thresholds. Raw receipts and images are under screenshots/milestone-c/. CPU submission is not GPU duration. No universal60FPS, physical-phone or Playables claim.

## Actual authored stages

Real production input: opening, same shaft focus after partial exploration, and an isolated fully discovered renderer fixture. Same viewports/camera policy and pixel caps. The revised C map deliberately has different terrain/discovery/rocks, so these alone are not identical-state measurements.120 real RAF samples per case, first discarded; no mocked clock.

| Scene | Viewport | B.6 median /p95 ms | C median /p95 ms | Calls | Triangles | CPU submission ms |
| --- | --- | --- | --- | --- | --- | --- |
| opening | 390×844 | 16.7 /16.7 | 16.7 /16.8 | 62 →62 | 12464 →12464 | 0.56 →0.52 |
| partial | 390×844 | 16.7 /16.7 | 16.7 /16.7 | 73 →74 | 18044 →17764 | 0.61 →0.66 |
| full | 390×844 | 33.3 /33.4 | 33.3 /33.4 | 76 →76 | 107284 →106588 | 1.13 →1.15 |
| opening | 844×390 | 16.7 /16.7 | 16.7 /16.7 | 61 →61 | 10928 →10928 | 0.52 →0.53 |
| partial | 844×390 | 16.7 /16.7 | 16.7 /16.8 | 68 →69 | 16988 →16708 | 0.63 →0.7 |
| full | 844×390 | 16.7 /33.4 | 16.7 /33.4 | 63 →63 | 70048 →69352 | 1.08 →1.05 |
| opening | 1920×1080 | 16.7 /16.8 | 16.7 /16.7 | 62 →62 | 12464 →12464 | 0.61 →0.57 |
| partial | 1920×1080 | 16.7 /16.7 | 16.7 /16.7 | 73 →74 | 18044 →17764 | 0.79 →0.84 |
| full | 1920×1080 | 33.3 /33.4 | 16.7 /33.4 | 69 →69 | 71056 →70360 | 1.14 →1.1 |

## Identical-state renderer control

Both preserved B.6 and C renderers consume the exact same three serialized B.6 states in docs/testing/c-matched-states.json, same original B.6 UI geometry/CSS, dimensions, camera, discovery and terrain. The script asserts identical calls, triangles, tile projection and pixel ratio for every pair. This separates renderer cost from intentional content changes. The baseline source was preserved locally before C; no baseline runtime is shipped.120 real RAF samples per case.

| Scene | Viewport | B.6 median /p95 ms | C median /p95 ms | Identical calls | Identical triangles | CPU submission ms |
| --- | --- | --- | --- | --- | --- | --- |
| opening | 390×844 | 16.7 /16.7 | 16.7 /16.8 | 62 | 12464 | 1.02 →1.04 |
| partial | 390×844 | 16.7 /16.8 | 16.7 /16.7 | 73 | 18044 | 1.13 →1.18 |
| full | 390×844 | 33.3 /33.4 | 33.3 /33.4 | 77 | 107452 | 1.14 →1.08 |
| opening | 844×390 | 16.7 /16.7 | 16.7 /16.7 | 61 | 10928 | 1 →0.98 |
| partial | 844×390 | 16.7 /16.8 | 16.7 /16.8 | 68 | 16988 | 1.09 →1.11 |
| full | 844×390 | 16.7 /33.4 | 16.7 /33.4 | 68 | 70888 | 1.03 →1 |
| opening | 1920×1080 | 16.7 /16.8 | 16.7 /16.8 | 62 | 12464 | 1.04 →0.99 |
| partial | 1920×1080 | 16.7 /16.8 | 16.7 /16.7 | 73 | 18044 | 1.18 →1.16 |
| full | 1920×1080 | 16.7 /33.4 | 33.2 /33.4 | 70 | 71224 | 1.05 →1.07 |

Fully exposed desktop varied16.7→33.2ms in this control despite identical geometry/visibility. This is a measured regression in that sample, still below the unchanged34ms median gate; its cause is not established. Historical software-renderer variability remains relevant, not an excuse to omit the result. Authored-stage and control readings differ, so neither proves a stable full-world60FPS rate.

## Active explosion/collapse stress and reset

QA-only valid scene with13 rocks, three120-tick charges, multiple fragile bands and a protected ceiling. Three simultaneous blasts release stacked rocks into local cascades. Reuses the production controller/Core/renderer.180 real RAF samples cover fuse/explosion/falls and settlement; peak counters are sampled throughout. It is an active diagnostic, not the theoretical densest possible authored scene. Ten resets per layout retain warmed geometry/texture counts and clear particles.

| Viewport | Median /p95 ms | Peak calls | Peak triangles | Peak particles | Blasts /fragile breaks |
| --- | --- | --- | --- | --- | --- |
| 390×844 | 16.7 /33.3 | 26 | 40772 | 48 | 3 /3 |
| 844×390 | 16.7 /16.8 | 26 | 40872 | 48 | 3 /3 |
| 1920×1080 | 16.7 /33.4 | 26 | 40872 | 48 | 3 /3 |

All existing budgets remain: median<34ms, calls<90, triangles<150k, DPR≤1.5,400k-pixel buffer and48 particles. Original instancing/chunk cache, lights and geometry/material reuse remain; no postprocessing. Full browser startup, stress and resource assertions are retained. Device hardware/GPU/mobile-browser profiling remains unverified; user-reported smooth real-desktop play remains separate evidence.
