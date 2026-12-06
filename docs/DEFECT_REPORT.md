# Frame-by-Frame Defect Investigation — Root Causes & Fixes

Scope: bowstring rendering, arrow attachment/release, shooting animation,
projectile lifecycle. Character artwork, background, HUD, scoring rules,
spawn fairness systems and layout were preserved except where a defect's
root cause lived there (noted per item). Screenshots: `qa-screenshots/`
(rig-ready/draw/release/recover, rig-bowstring-*, 03-gameplay, 09-replay-mobile)
and `docs/character/pose_*.jpg`.

## Defect 1 — Extra triangular bowstring (P0)

**Root cause (two compounding bugs, both reproduced numerically in-browser):**

1. **Wrong local transform in `RahulRig.applyPose`.** The hand-derived string
   centre was computed as `rot(handDesign, gripNow, -aimDelta)`, which returns
   `gripNow + R(-aim)·(hand-gripNow)` — a *world* point — but was used as a
   *bow-group-local* point. Live inspection showed `stringCenter = (+497, +212)`
   design units (right of the bow) instead of the correct (−506, −85). The
   Graphics path tip→centre→tip therefore drew a mirrored triangle to the
   right of the bow at every aiming angle, exactly as recorded.
2. **Stale string pixels baked into segment sprites.** Layers cut from the
   base illustration contained the original drawn string; those fragments
   don't follow the Graphics string when aiming.

**Fix:**
- Hand-local point now inverse-rotates only the offset vector
  (`R(-aim)·(hand-gripNow)`, no re-translation). Verified in browser:
  single V string tip→draw-hand→tip at all tested angles
  (`qa-screenshots/rig-bowstring-*.png`), exactly one Graphics renderer
  (scene-graph inspection: 1 Graphics object, in `BowController`).
- Asset regeneration subtracts the original string corridor from **every**
  layer (tips preserved within 20 px discs); the Graphics string is now the
  only string. Bottom tip endpoint corrected to the measured limb tip
  (863, 930) — line width 6 design px.
- READY overlay vs original after regen: 0.21% alpha missing (shaft slot +
  grip edge), 0 extra pixels — see CHARACTER_RIG.md.

## Defect 2 — Nocked arrow never detaches (P0)

**Root cause:** shaft/fletching pixels from the base illustration were baked
into the forearm segments. `BowController.setNockedVisible(false)` hid the
arrow-figure sprite, but the segment-baked shaft stayed visible in the bow
at all times — an apparent second, permanently attached arrow.

**Fix (single-arrow ownership):**
- Assets regenerated with the shaft core band (26 px) subtracted from all
  four arm segments. The only nocked-arrow pixels now live in
  `arrow_figure`, owned by `BowController`.
- Lifecycle: READY/DRAW arrow visible & aligned (tail tracks the hand along
  the aim axis); RELEASE spawns the projectile from the rig's release point
  and hides the figure in the same call; RECOVER restores it only at the end.
- Evidence: `rig-draw.png` / `rig-release.png` frames show one arrow leaving;
  shot log (below) shows exactly one projectile per release event.

## Defect 3 — Shooting animation appears static (P0)

**Root cause:** the draw/release wrist deltas were −16/+18 design px (≈5 px
on screen) and the pull direction moved the wrist *toward* the shoulder into
the IK solver's near-singular zone (dist 25 px < |L1−L2|), so the visible
motion was negligible even though the state machine ran.

**Fix:**
- Wrist targets redefined along the forearm arc (verified in composites):
  READY (470,440) → PULLED (458,408) → RELEASED (474,464) → READY, with a
  small aim follow-through kick (+0.045 rad) at release and root recoil.
- The projectile now spawns **only** from `RahulAnimator.release()`, and the
  string centre is hand-derived from the same pose object every frame —
  character, string and projectile share one authoritative pose state.
- 100-shot stability (`scripts/rig-stability.mjs`): animator pose returns
  *exactly* to reference after every shot; READY frame pixel-diff vs start
  16/218,400 px (test-target lag only).

## Defect 4 — Projectile lifecycle (P0/P1)

**Root cause:** arrows were homing missiles locked to a tapped balloon
(targetId), so misses were impossible by construction and accuracy only
measured taps. No launch data existed to audit.

**Fix:**
- New ballistic system (`systems/Ballistic.ts`, `ArrowManager`): fixed
  1/120 s steps with render interpolation, gravity 1300 px/s², velocity
  solved to the tap point for a bounded flight time (0.32–0.95 s), speed and
  launch-angle clamped. Swept-segment CCD each substep against moving
  balloon centres (radius inflated by balloon travel); first contact wins;
  expiry/off-screen = miss; pool cleans up on settle.
- Tap-anywhere input (`GameScene.tryShootAt`): any canvas pointerdown below
  the HUD fires toward the tap point clamped into the ±40° cone (min 90 px
  from grip); HUD/DOM controls never reach the canvas.
- **Shot log** (ring of last 80, `getShotLog()`): sample from the 100-shot run —
  `#97 origin=(292,460) aim=(831,300) v=(1062,-645) hit 442ms`,
  `#98 … v=(1034,-785) miss 925ms`, `#101 … hit 450ms`.
  Origins cluster at the bow release point; |v| ≤ ~1300; every shot ends
  hit-or-miss exactly once (stress invariant hits+misses=shots verified).

## Defect 5 — Synchronisation

Release event, string snap (releaseFactor 0→1 in 70 ms), recoil and the
projectile spawn all fire from the single `RELEASE` transition; the queue
(max 4) serialises rapid shots; pause during flight freezes the fixed-step
accumulator with the scene; restart clears projectiles/balloons/log poses.

## Related adjustments made only where the root cause lived there

- Balloon spawning: lane-based entries (bottom/right edges), randomized
  velocities, cone steering, separation ≥105 px, min distance from bow —
  debug shows `spawned=22 inCone=22 invalid=0`, avg zone time ≈4.3 s.
- Scaling: Rahul −12% (portrait 35% / landscape 45% of height), balloons
  −22% diameter — proportions unchanged, faces still readable in captures.
- Difficulty tables retuned to controlled progression (Normal 2000→950 ms,
  85→210 px/s, max 6; Easy/Hard likewise) — no spikes.
- Scoring rules unchanged (escape ≠ miss; escape does not reset streak).

## Test results

- Unit: **71/71 pass** (incl. new ballistic suite: trajectory-through-target,
  parabolic mid-point, speed/angle clamps, swept CCD).
- Browser e2e: **20/20 pass** (tap-empty-space shot, ticker, debug overlay,
  pause/resume, stress integrity shots=hits+misses, game-over/replay, mobile).
- Rig stability: **100 shots PASS**, pose exact-restore, zero page errors.
- Visual: four-state frame sequence + bowstring close-ups inspected
  (`qa-screenshots/rig-*.png`, `docs/character/pose_*.jpg`).

## Remaining limitations

- Aim is clamped to the ±40° cone (by design); taps behind/above snap to the
  cone edge and can miss — intended.
- At cone extremes (±40°) seam wedges of a few pixels can open at
  shoulders/elbows despite joint caps; draw-sleeve bunch swings slightly in
  RELEASE. Both are sub-perceptual at game scale but present in close crops.
- Ballistic aiming at a *moving* balloon requires leading the target — bot
  accuracy in stress tests (~30–40%) reflects that; human playtest tuning of
  gravity/flight-time may still be wanted.
- Physical-device verification (touch feel, speakers, FPS) remains outstanding.

## Second recording (20261206-1249) � frame-by-frame findings

131 frames / 30 fps analysed (frame diffs + full-size crops). The recording shows the pre-reconstruction build's remaining artefacts in motion: (1) green background streaks showing through sleeve/torso slots while segments rotate (body-hole fill capped at 44px left see-through wedges), (2) the drawing hand lifting OFF the arrow shaft during DRAW (wrist target (458,408) rotated the forearm ~50 deg, hand ended ~50px above the shaft line), (3) a limb fragment inside the bow-forearm segment detaching from the limb at aim extremes, (4) RELEASED wrist target swinging the draw elbow ~49 deg, flapping the sleeve bunch.

Fixes: body solid-hole fill raised to 240px (no see-through; bow-limb hole stays capped to avoid ghosts - overlay now 99.86% alpha / 0 extra px); limb exclusion in bow forearm deepened then balanced at 6px dilation; wrist targets redefined on the forearm arc - PULLED (440,440) keeps the hand on the shaft line, RELEASED (473,459) keeps elbow travel small; joint discs were tried and removed (protruded as white blobs - caps + full fill solved it instead). Verified: rig-test captures at +/-aim extremes and mid-DRAW/RELEASE show a single string, hand on shaft, arrow detaching cleanly, no green slots, no fragments; 100-shot stability PASS (exact pose restore); e2e 20/20.


## Hands/bow verification addendum

Zoomed rig-test crops (qa-screenshots/verify-ready.png, verify-draw.png) were measured against the pack sprites: draw fist centroid measured from forearm_hand_left alpha (263,170 rel pivot (238,50), pinch point (245,20) -> scaled (201,16)) replaced the assumed offset (168,-4) which had placed the string apex/arrow tail ~45 design px behind the fingers. Bow sleeve scale reduced 0.65->0.50 so the cuff tucks at the elbow instead of draping below the forearm. Result verified in crops: draw fingers meet string+nock at the chin anchor, bow fingers wrap the grip with wrist aligned, single V string, clean detachment (projectile visible in flight, nothing left in the bow). 100-shot stability PASS; e2e 20/20.

