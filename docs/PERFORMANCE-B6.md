# B.6 matched production profiles

Real Chromium RAF samples (120 frames per scene, first discarded), 2026-10-24. No mocked clock, forced GPU backend or changed thresholds. B.5 baseline sources: commit4478c05. Identical viewport, authored map, canonical player position, discovery words, ladders and wallet are checked by scripts/report-b6.mjs. Fully revealed is the same QA-only renderer fixture, never shipped. Camera coverage and application rectangle intentionally differ: the after rendering uses B.6 framing, not a claim that drawing-buffer dimensions remained identical.

| Scene | Viewport | Before median /p95 ms | After median /p95 ms | Draw calls | Triangles | CPU submission ms |
| --- | --- | --- | --- | --- | --- | --- |
| opening | 390×844 | 16.7 /16.8 | 16.7 /16.7 | 61 →62 | 12224 →12464 | 0.59 →0.68 |
| partial | 390×844 | 16.7 /16.7 | 16.7 /16.7 | 71 →73 | 16844 →18044 | 0.69 →0.75 |
| full | 390×844 | 33.4 /50 | 33.3 /33.4 | 75 →76 | 87064 →107284 | 1.29 →1.31 |
| opening | 844×390 | 16.7 /16.7 | 16.7 /16.7 | 60 →61 | 10688 →10928 | 0.53 →0.55 |
| partial | 844×390 | 16.7 /16.8 | 16.7 /16.7 | 66 →68 | 15968 →16988 | 0.66 →0.76 |
| full | 844×390 | 16.7 /33.4 | 16.7 /33.4 | 57 →63 | 56792 →70048 | 1.14 →1.13 |
| opening | 1920×1080 | 16.7 /16.8 | 16.7 /16.7 | 61 →62 | 12224 →12464 | 0.6 →0.63 |
| partial | 1920×1080 | 16.7 /16.8 | 16.7 /16.8 | 71 →73 | 16844 →18044 | 0.74 →0.8 |
| full | 1920×1080 | 33.3 /33.4 | 33.3 /33.4 | 67 →69 | 57856 →71056 | 1.21 →1.2 |
| opening | 1280×720 | 16.7 /16.8 | 16.7 /16.7 | 60 →61 | 10688 →10928 | 0.61 →0.6 |
| partial | 1280×720 | 16.7 /16.8 | 16.7 /16.8 | 69 →72 | 16664 →17936 | 0.73 →0.78 |
| full | 1280×720 | 33.3 /33.4 | 16.8 /33.4 | 67 →69 | 57856 →71056 | 1.28 →1.19 |
| opening | 768×1024 | 16.7 /16.7 | 16.7 /16.7 | 61 →62 | 12224 →12464 | 0.58 →0.62 |
| partial | 768×1024 | 16.7 /33.3 | 16.7 /16.7 | 71 →73 | 16844 →18044 | 0.88 →0.75 |
| full | 768×1024 | 49.9 /50.1 | 33.2 /33.4 | 75 →68 | 87064 →70700 | 1.33 →1.21 |

Raw samples/telemetry: screenshots/milestone-b6/{before,after}/metrics.json; concise comparison: screenshots/milestone-b6/comparison.json. All idle samples require unchanged chunk rebuild counters. This controlled local comparison is separate from the full browser suite's existing startup gates. No universal60FPS, hardware-mobile or Playables claim. Historical SwiftShader failures remain in IMPLEMENTATION_STATUS.md.

Rendering retains the1.5 DPR ceiling and400,000-pixel drawing-buffer cap, orthographic compensation, light count, particle limit, instancing and eight-row chunks. Rounded relief adds one shared batch per visible chunk (usually1–3 calls); no per-deposit lights, bloom, postprocessing or per-frame fog geometry rebuilding. The full scene remains costlier than opening/partial scenes; better measurements at some sizes do not establish a hardware performance improvement.
