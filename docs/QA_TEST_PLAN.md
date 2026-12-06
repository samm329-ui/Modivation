# Modi Promise Pop — QA Test Plan & Results

Based on the QA specification (character, animation, aiming, projectiles,
balloons, burst, scoring, responsiveness, states, performance, content).
Legend: ✅ verified in this environment · ◐ partial · ⚠️ NOT VERIFIED (manual/physical device needed).

## Automated tests (run: `npm test` — Vitest, 58 tests, all passing)

| Area | Suite | Coverage |
| --- | --- | --- |
| Scoring/combos/expiry | `tests/score.test.ts` | Tier awards 10/20/30/50 sequence, miss+escape resets, 2.5 s expiry boundary, promises vs controversies, reset |
| Accuracy/rating | same | Spec table (0/0, 1/1, 2/1, 10/8, 20/15, 100/87), no divide-by-zero, Master volume gate |
| Difficulty | `tests/difficulty.test.ts` | All endpoint tables, monotonic eased interpolation (p² midpoint), clamping, stage boundaries (9.9/10…59.9/60), group-spawn gates |
| IK & collision maths | `tests/ik.test.ts` | Bone lengths preserved, reach clamp, straight-arm stability, bend-sign stability, aim clamp, angle wrap, swept segment distance (no tunnelling) |
| State machine | `tests/statemachine.test.ts` | Full legal journey, illegal-jump rejection, resume semantics, single GAME_OVER event, gameplay-live gate |
| Political content | `tests/content.test.ts` | POL-001…010: source URL/date/title present, draft never drawn, expired controversy excluded, disputed ⇒ both positions present, no-repeat-until-exhausted, separate pools, ~20% controversy mix, reset |
| Storage | `tests/storage.test.ts` | Defaults, best-score tracking + reload, corrupted JSON fallbacks, null-store operation, preference persistence |
| Seeded RNG | `tests/seededrandom.test.ts` | Determinism per seed, bounds, shuffle is a permutation |

## Browser end-to-end (run: `npm run test:e2e` — Playwright-core + Edge, 16/16 passing)

`scripts/e2e-smoke.mjs` against the production build. Screenshots in `qa-screenshots/`.

| Check | Result |
| --- | --- |
| Load: home visible, loading hidden, **zero console errors** | ✅ |
| Countdown shows, HUD appears in PLAYING | ✅ |
| Tapping balloons bursts them, score increases (combo ×2 observed) | ✅ |
| Reveal toast appears after a burst | ✅ |
| Space pauses (overlay), Resume works | ✅ |
| Reveal Details opens sheet + pauses; Continue resumes | ✅ |
| Rapid-fire stress (18 s): `hits + misses = shotsFired`, score sane (22/22 hits, no dupes) | ✅ |
| Rig test mode (`?rigtest=1`): loads, aims, shoots | ✅ (also screenshot-verified aim pose) |
| Timer end → game-over scorecard; Play Again restarts into PLAYING | ✅ |
| Mobile portrait 390×844: home, start, game-over, replay; **no page errors** | ✅ |
| Desktop 1280×800 layout | ✅ (screenshots) |

## Visual verification (screenshots inspected this build)

- Rig assembly v1→v5 composite iterations fixed cutout-bleed fragments; final
  rig in-game (home/gameplay/rig-test screenshots) shows no floating parts,
  correct layering (quiver behind torso, hands on bow/string), bow rotating
  to aim in rig test.
- Bugs found & fixed via screenshots: targeted-balloon scale explosion
  (absolute `setScale` replaced base display scale), toast blocking balloon
  taps (now click-through except Details), portrait home panel hiding Rahul
  (panel moved under title), decor balloon overlapping the logo.

## Defect watchlist (from QA spec) — status

| ID | Risk | Status |
| --- | --- | --- |
| BUG-001 | Character joint gaps at extreme poses | ◐ Mitigated by design (pose-preserving animation, clamped cone); residual risk at cone extremes — see CHARACTER_RIG.md. Not fully eliminable without repainting hidden anatomy. |
| BUG-002 | Bow/hand misalignment | ✅ Calibrated composite; gripping fist stays on grip during aim (pivot at grip); screenshot-verified. |
| BUG-003 | Arrow collision duplication | ✅ Idempotent `beginDestroy`; stress test stat integrity passed. |
| BUG-004 | Spawn outside aiming cone | ✅ Spawner restricted to x ≥ bowTip+60; aim cone clamped; rig-test verified. |
| BUG-005 | Duplicate score awards | ✅ Single-gate destruction; unit + stress tests. |
| BUG-006 | Animation drift after repeated shots | ✅ Animator always returns to exact READY pose; queue serialises shots; stress test clean. |
| BUG-007 | Wrong notification association | ✅ Card assigned at spawn, revealed from that balloon only; unit-tested pools. |
| BUG-008 | Memory growth after restarts | ◐ Entities pooled/cleared, single Phaser instance; 20-restart soak ⚠️ NOT VERIFIED (needs long manual/automated soak). |

## NOT VERIFIED (requires manual/physical testing — do not claim otherwise)

- ⚠️ Real-device touch feel (Android Chrome / iOS Safari hardware, thumb reach, double-tap zoom behaviour on physical devices).
- ⚠️ 320×568 / 360×800 / 430×932 / tablet viewports (only 390×844 mobile + 1280×800 desktop rendered).
- ⚠️ 60 FPS measurement & frame-time/memory profiling on mid/low-end hardware (DevTools/real devices).
- ⚠️ Extended 10-minute soak & 20× restart leak check (BUG-008).
- ⚠️ Browser matrix: Firefox, Safari (only Edge/Chromium exercised).
- ⚠️ Share sheet on a real mobile OS; clipboard permission quirks.
- ⚠️ Political-content legal/editorial review by a human editor (cards are
  source-linked and conservative, but publication review is a human gate).

## Release gates (QA spec §17)

| Gate | Status |
| --- | --- |
| 1 Artwork assembly | ✅ cleaned + composite-calibrated |
| 2 Animation (4 states, repeated shots) | ✅ rig-test + stress verified in Chromium |
| 3 Gameplay (spawn/shoot/burst/reveal) | ✅ e2e verified |
| 4 Logic (score/stats/difficulty) | ✅ 58 unit tests |
| 5 Devices/responsive | ◐ desktop + 390×844 verified; matrix ⚠️ |
| 6 Stability/lifecycle | ◐ pause/reveal/visibility paths coded + e2e; soak ⚠️ |
| 7 Content editorial | ◐ verified-status cards only, sources linked; human review ⚠️ |
| 8 Production build + deploy | ✅ build passes; Vercel config ready, deploy is a manual step (DEPLOYMENT.md) |

## Correction pass (visual/gameplay fixes) � verification
- Rig recalibrated via PIL composites v6-v11: raised bow (chin height), bow fist centred on handle, bent draw arm with rakhi hand on string/nock, sleeve tubes dropped. Verified in desktop + mobile + rig-test screenshots.
- ConeGeometry unit tests (6) + debug overlay instrumentation: spawned/inCone/invalidSpawns, avg zone/projectile times, combo reset reasons (`  ` key or ?debug=1). E2E asserts inCone/spawned > 0.8 (observed 8/8, 9/9, invalid=0).
- Notifications: card/toast/sheet DOM removed (asserted in e2e); ticker pointer-events:none asserted; ticker text compactness asserted.
- Combo logic: escape no longer resets streak (unit test updated); stress decay explained by debug comboReset counters (miss/timeout only).
- Sound redesigned (dry 60-100ms pop with pitch jitter, bowstring twang) � code-level only; device speaker check still NOT VERIFIED.
- Totals after correction pass: 64 unit tests pass; e2e 19/19 pass.


## Reconstruction verification
- Overlay vs original base pose: 99.89% alpha coverage, 0 extra px, 0.16% RGB diffs (docs/character/diff_ready.jpg).
- Pose composites READY/DRAW/RELEASE/RECOVER (docs/character/pose_*.jpg) + in-game rig-test captures.
- 100-shot stability (scripts/rig-stability.mjs): animator pose returns exactly to reference; READY frame pixel-diff 16/218400 px.
- Full e2e re-run after reconstruction: 19/19 pass; unit tests 64/64.

