# YouTube Playables readiness

**Reviewed and locally verified:** 2026-12-12. This is a readiness report, not a certification claim. Requirements marked **MUST** are mandatory; **SHOULD** items are recommendations.

## Renderer and architecture

Keep Three.js r180 as the visible WebGL renderer. YouTube Playables accepts standard web rendering APIs and lists both Three.js and Phaser among engines used for Playables. Three.js already supplies the project's readable, dimensional 2.5D mine; changing renderer would add migration risk without improving platform eligibility. Keep Phaser 3.90.0 for its existing scene/fixed-step lifecycle integration. The deterministic TypeScript Core remains independent of Phaser, Three.js, DOM, browser APIs and the Playables SDK. No runtime dependency was added.

See the implementation plan in [PLAYABLES-READINESS-PLAN.md](PLAYABLES-READINESS-PLAN.md).

## Local implementation

| Requirement | Local implementation and evidence |
| --- | --- |
| Load SDK before game code; signal loading and interactive readiness in order (**MUST**) | Google SDK script is in `index.html` before the application module. `firstFrameReady()` follows the first rendered loading/game frame. Input stays disabled while `loadData()` is pending. `gameReady()` follows the completed load handling. Fake-host browser coverage verifies ordering. |
| Ready state and entry flow (**MUST**) | The title screen is interactive and appears only after cloud load completes. It offers Start/Continue, Options and How to Play. The simulation pauses at the menu and starts on the primary action or gameplay input. Google documents a ready main menu as a valid `gameReady()` state. Manual integrated-browser inspection confirmed the menu, options dialog and transition into gameplay; phone aspect-ratio emulation was not run for this UI update. |
| Cloud progress only; load successfully before saving; read older saves (**MUST**) | `src/platform/save.ts` validates versioned campaign/runtime snapshots and migrates the former campaign-only format. `src/platform/youtube-playables.ts` permits writes only after a successful load. Invalid or unavailable cloud data is surfaced and never overwritten. Saves are serialized and bounded to 500 KiB. No local-storage or other progress-save path is used. Unit and fake-host browser tests cover ordering, migration, invalid saves and pause-save behavior. |
| Save material progress and respect the final-flush limit (**MUST / SHOULD**) | Progress events schedule debounced saves; upgrades, restarts and pauses flush current state. Google's exit flush is best-effort and limited to 64 KiB, so the game also saves at material milestones. Actual YouTube ingestion still needs to confirm host behavior. |
| Host audio state and mute (**MUST**) | `isAudioEnabled()` and `onAudioEnabledChange()` gate all synthesized game audio. The standalone sound-effects button is hidden in Playables mode; the Options dialog's separate sound-effects switch is granular and cannot override host mute. Audio does not start until a user gesture. Fake-host browser coverage toggles host audio state. |
| Host pause/resume (**MUST**) | `onPause` freezes the Phaser scene and authoritative tick, disables input, suspends audio and flushes progress. Only `onResume` restores host-suspended play. The game does not use Page Visibility/blur as its Playables lifecycle. Fake-host browser coverage checks frozen state and resume. |
| Responsive play, mouse/touch, state-preserving resize, Escape behavior (**MUST**) | Browser suite exercises keyboard, mouse, touch and simultaneous pointers. The Playables-specific viewport test checks all nine examples listed in the design guidance: 9:32, 9:21, 9:16, 3:4, 1:1, 4:3, 16:9, 21:9 and 32:9. It checks state preservation and in-bounds 44px game controls at each size. Escape is not canceled with `preventDefault()`. |
| Clear game feedback from manual playtest (**quality fix**) | A locked exit states the exact remaining gold quota. Tool feedback explains occupied cells, missing ground/anchor, range and other placement conditions. Help now describes ladder grip and platform placement. These changes do not alter simulation rules. |
| External services, privacy and bundle size | Runtime content is local; the required YouTube SDK is the only external script. No ads, sign-in, tracking, CDN art or other network dependency was added. Production output: JS 2,055.25 kB minified / 492.47 kB gzip; CSS 10.56 kB / 3.23 kB gzip; HTML 6.20 kB / 2.34 kB gzip. This is well below the mandatory 30 MiB initial-load limit and below the recommended 15 MiB compressed target. The single raw JS file exceeds Google's **recommended** 512 KiB per-file size, but is below the mandatory 30 MiB per-file limit; Vite reports a non-fatal chunk-size advisory. |

Automated checks on 2026-12-12: **215 unit tests passed**, strict TypeScript passed, ESLint passed, production build passed. The full Chromium run reported **61/61 cases passed**. After expanding the Playables layout case to all nine documented aspect ratios, the three Playables-specific Chromium cases passed again. The local Playwright/Vite runner remained alive after printing its final passing case and was manually stopped; no assertion failures were reported. The actual build was unchanged between those runs.

Earlier SwiftShader testing of a fully discovered portrait mine recorded a 49.9 ms median. Later matched B.6/C profiles on the same detailed workload recorded 33.3 ms, under the project's existing 34 ms local median gate; current opening and active-hazard browser budgets also pass. The original slow receipt remains documented in `docs/PERFORMANCE-B.md`, and no physical-device GPU or YouTube-app performance claim is made. YouTube's published stability rules do not define a universal FPS threshold.

## Remaining release gates

These are not locally verifiable and remain **unverified**, not passed:

- Official Playables Test Suite and Developer Portal ingestion, SDK traces and bundle analysis.
- Cold-load-under-five-seconds and peak-heap measurements on representative devices and network conditions.
- Physical YouTube app testing on Android and iOS, plus the full YouTube-supported browser matrix. Local coverage uses desktop Chrome with emulated touch and responsive viewport sizes; it does not certify device WebGL implementations.
- Portal metadata, thumbnails, IARC/content review, rights clearance and YouTube policy approval. YouTube requires content suitable for a general audience aged 13+ and not specifically made for kids; friendly art can remain, but the eventual product positioning and listing must follow that rule.

Google currently describes developer access as early access and provides an interest form. Submission and review are still separate from this local engineering pass.

## Official sources

- [Playables overview and supported web engines](https://developers.google.com/youtube/gaming/playables)
- [Integration requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration)
- [Design requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_design)
- [Stability and performance requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_stability)
- [Trust and Safety requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_trustsafety)
- [Official Playables Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite)
