# Expedition playability audit

## Can a player finish?

All 31 selectable mines have a verified route with three stars, positive stamina and a return to the surface. The routes rescue all 18 miners, collect the six totems, reach the depth target in Cave-in! and return to daylight in Trapped! They unlock the Legendary Mine and clear it. No starting resources, layout changes, upgrades or extra lives were granted by the test. The two standalone challenges remain available through their existing menu entries.

[Results for every mine](expedition-routes.md) · [Three-star economics and alternate routes](expedition-stars.md)

The original automated test called Finish underground on nine routes. That bypassed the surface restriction in the interface. The affected mines were 6, 9, 11, 13, 16, 17, Bonus 1, Bonus 3 and Legendary. Requiring a real return and stamina above zero closed this gap. It did not require a change to any map.

## How the runs were checked

1. Starting with an empty journal, the planner reads the whole map including fogged tiles. It submits regular movement, digging, tool and shop actions to the fixed-step simulation. It waits out fuses and has level-specific preferences. The planner closes the supply menu as the player would. Each selectable mine goes through save encoding and decoding after 12 decisions. The tests reject unexpected dead-end prompts, skipped objectives and premature exhaustion.
2. On the production build, a fresh mobile-sized Chrome context loads the actual surface save from each winning run. Touch input acknowledges the star prompt, leaves the mine, checks the result, opens the map and starts a replay. Saved stars, best scores, totems and unlocks must match the engine. The full route runs in the engine. Browser automation covers the finish and replay sequence on every map plus separate live input tests.
3. Five seeded off-route attempts per selectable mine tried different movements and tools. These trials unlock just the mine under test and skip shop purchases. Across 155 attempts, 130,406 turns and 5,320 restored checkpoints, every attempt reached exhaustion. No action stalled or checkpoint failed. Exhaustion is expected here because the random player never chooses to leave. This is a stress test, not a player failure rate.
4. A deliberately blocked save, a pocket with a potential moving threat and a run on its last point of stamina exercise recovery in Chrome. The tests reload the Game Over screen, verify Escape cannot resume a failed attempt and check that restart retains an earlier best score. No naturally sealed pocket occurred during the random trials.
5. The 11 non-menu layouts stay separate. Ten have a positive score target and passed the first-star and surface checks in isolation. Record 40 has zero thresholds and no playable finish contract. It passed movement and geometry checks only. None of these trials creates a new progression route.

## What works well

- The campaign can be cleared without permanent upgrades. Rescues and totems offer a different way to earn gold. The four-rescue route through A Long Way Down earned 113,000, including 82,000 in rescue awards.
- Banking changes the route a player chooses. The first mine needed just 36 turns on the tested path. The current tutorial offers a different viable route to six chunks, tested with keyboard input in Chrome.
- There is meaningful room to improve travel choices. Changing only how much the planner favors nearby rewards in Vinland reduced the route from 541 to 412 turns and raised remaining stamina from 56 to 160 at the same 50,000 score. In Bonus 1 another route earned 106,000 with 73 stamina left instead of 94,000 with six. Both rescued all four miners.
- Progress survived a save during each mine, a surface exit and replay. The browser check caught no discrepancy between the stored journal and expected unlocks.

## Failure and recovery

At zero stamina the game settles the score as before. Banked gold and direct awards count, carried chunks do not. Game Over explains exhaustion and offers Restart mine and Mine map. A star already earned can still count under the existing exhaustion rules.

For an idle player the tunnel search considers connected passages, lava, upward digging restrictions, pack capacity, rescue and depth opportunities, bank deposits, available charges and affordable shop charges. Pending motion, a supply selection, a fuse or falling debris postpones judgment. A star alone cannot get a player out of an underground pocket.

A sealed underground pocket shows Game Over and offers restart or the map. This does not award an underground finish. A player with an uncertain escape can keep exploring or retry. The game never resets the attempt without input. The check is conservative. It does not solve all future hazard changes, predict whether remaining gold is enough, or guarantee that a route is affordable in stamina.

## Three-star verification

The [replay test](../tests/levels/star-replay.test.ts) starts with a new journal and enforces each unlock before entering. It executes 16,510 turns across 31 mines, restores each attempt halfway through its input sequence, checks objectives and exits, then saves and reloads the updated journal. The result is **93/93** with a 15-chunk pack, standard boots and no brace upgrades. The browser audit with `--stars` restores each earned surface state before leaving, checks three filled stars, saves through the UI and starts a replay.

The [input traces](../tests/levels/star-routes.json) use l, r, u and d for single directional commands. A through H select shop slots 0 through 7 at a bank or supply box. A period closes a box. Digits select kits and explosive commands wait 60 ticks. The [runner](../tests/levels/starReplay.ts) uses normal action costs and rejects blocked moves, failed purchases and invalid saves. These test files are excluded from the shipped game. Routes were selected with full map knowledge by varying reward priorities, digging costs in the planner, hazard avoidance, shopping and the amount carried before banking. The game itself uses unchanged prices, thresholds and movement costs.

### Economy and equipment

- Together the routes earned 2,749,000 net gold against 2,722,000 required. Purchases cost 114,000 across 27 mines. The runs used 111 blasts, 75 supports and 151 bank arrivals. Rest restored 2,920 stamina.
- 22 routes ended exactly on the third threshold. Another six finished only 500 gold above it. This reflects stopping once the target was reached. It does not measure ore scarcity. The shop now previews current price modifiers, resulting gold and lost stars before spending. Free caches and purchases that preserve the rating need no extra tap.
- The narrowest stamina margins were Vinland (2), Capped With Fire (5), A Gas Problem (5) and Lost and Found (11). The optional [alternate traces](../tests/levels/upgraded-routes.json) ended with 40, 65, 12 and 99 respectively. They used different routes and equipment. These results cannot isolate the effect of equipment alone.
- Permanent upgrades are available in Bonus 4, Bonus 5 and Legendary, one per eligible mine. The audit checks each initial option and rejects a second purchase in the same mine. It also checks a second journal branch that replays those three mines, buys pack ranks for 25,000 and 50,000, and buys boots for 25,000. The resulting 25-chunk pack and six-step stamina interval allow different routes. Replaying at lower scores leaves the saved stars intact. There are three purchase slots across nine possible ranks, so a player must specialize. No rebalance was required to establish solvability.

### Return assistance and cancelling digs

The optional trail is off by default. It minimizes walking cost to any surface cell over fully discovered passages, avoids visible actors, warning cells, blast zones, lava and lateral entry onto known ice, and charges gas as one energy per entry. Estimates include existing partial walking steps and boot upgrades. A warning appears with at most three points or 25% of estimated travel cost in reserve, whichever is larger. At or below the estimate a stronger warning appears because zero stamina immediately ends the run. Without a known path, the low-energy warning starts at 15% of starting stamina. These are advisory display thresholds only. Future gas spread, moving actors, collapses, excavation and travel from the surface to a bank are excluded.

The game distinguishes a tap from a sustained dig after ten simulation ticks. Stop dig, Space, a tap on the mole or a direction change cancels an unfinished swing. A quick release before ten ticks retains single-tap digging. Cancelling leaves the current layer, reserves, pack, score and stamina unchanged. Previous swings still count. Independent timers continue.

## Recommended next changes

| Priority | Finding | Suggested improvement and acceptance check |
|---|---|---|
| High | Vinland was cleared with only two energy remaining. | Observe first-time players reacting to the warning and finding BANK. Compare early returns against failed trips before changing stamina. |
| Medium | Way back only shows an already explored walkable route. | Check player understanding of missing paths after a collapse or a fog reset. Avoid revealing unexplored tiles. |
| Medium | The three upgrade purchases are permanent. | Test whether players understand the opportunity cost before buying a rank. |
| Medium | A solver can see through fog. It cannot measure whether players understand tools, the return path or the cost of mistakes. | Have first-time players try Digging, Explosives and a rescue mine without help. Record time to first deposit, wrong turns, abandoned attempts and whether they can explain the failure. Test on a real phone and in Telegram. |

The recovery priorities follow [Xbox Accessibility Guideline 108](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/108), which recommends ways to limit progress lost after failure. The [Game Accessibility Guidelines on practice](https://gameaccessibilityguidelines.com/include-a-means-of-practicing-without-failure-such-as-a-practice-level-or-sandbox-mode/) also support testing an optional practice space for charges and hazard timing. These are design recommendations. No checkpoints, new difficulty modes or economy changes were introduced.

## Reproduce

From the repository root with dependencies and Chrome installed, run the following. The audit and star scripts regenerate the two linked tables.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
node scripts/audit-campaign.mjs
node scripts/audit-campaign.mjs --stars
node scripts/stress-expedition.mjs
node scripts/probe-stars.mjs
```

The recorded routes demonstrate achievable outcomes. The tests do not certify every possible input order, equivalence to the original JAR or physical-device performance.
