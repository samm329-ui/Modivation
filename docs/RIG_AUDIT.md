# Rahul Rig — Code & Asset Audit + Hierarchical Architecture

Date benchmark: 2026-12-06. Trigger: frame-by-frame review of two gameplay
recordings (20261206-1238 and 20261206-1249) showing duplicated elements,
transparent holes and character breaking during movement. Character
placement/proportions were approved throughout; only the rig architecture
and asset masking were corrected. No commits were made for this pass.

## 1. Audit findings (what was actually wrong)

### 1.1 Asset-level defects (in the derivative PNGs, now fixed)

| # | Defect | Source | Fix |
| --- | --- | --- | --- |
| A1 | Original bowstring pixels baked into segment sprites → second stale diagonal string | Layers cut from the flattened illustration retained the drawn string | String corridor subtracted from every layer; string rendered solely by `BowController` Graphics |
| A2 | Original arrow shaft/fletching baked into forearm segments → arrow appears permanently attached after release | Same | Shaft core band subtracted from arm segments; only `arrow_figure` carries arrow pixels, hidden on release |
| A3 | See-through slots at sleeves/torso during rotation (green background through the body) | Body holes left by arm cuts were filled only within 44px; beyond that, transparent | Solid-hole fill raised to 240px from *character* sources only; bow-limb hole stays capped to avoid ghosting |
| A4 | Detached limb fragment below the bow hand at aim extremes | Limb pixels inside the bow-forearm hand box rotating with the forearm | Limb mask excluded from forearm segment (6px dilation margin) |
| A5 | String bottom endpoint overshot the limb tip by ~38 design px | Tip estimated from scaled previews | Measured from the limb alpha mask: bottom tip (863,930), top hook tip (792,104) |

Overlay validation after fixes (READY assembly vs original):
**99.86% alpha coverage, 0 extra pixels, 0.16–0.9% RGB seam differences**
(string crossings + grip seam). Residual missing ≈0.14% at the grip/riser
edge, covered by fingers/limb overlap at game scale.

### 1.2 Rig-level defects (architecture, now fixed)

| # | Defect | Fix |
| --- | --- | --- |
| R1 | Segments were flat siblings positioned independently each frame; joint connections depended on solver arithmetic staying perfect | True hierarchy (below): children are physically attached at shoulder/elbow pivots, so connections cannot drift apart |
| R2 | String centre computed with a wrong local transform (`gripNow` re-added), producing the mirrored extra triangle | Relative-vector inverse rotation only; verified live: centre (−506,−85) design units at READY |
| R3 | Draw wrist targets moved the hand off the shaft line and near the IK singularity, causing elbow flare/sleeve swing | Targets redefined on the forearm arc: READY (470,440) → PULLED (440,440) → RELEASED (473,459); hand stays on the arrow line |
| R4 | Joint discs tried as a patch protruded past sleeve silhouettes | Removed; integrity now from enlarged segment caps + full body fill |

## 2. Layer ownership map (single source of truth per region)

| Region | Owner (only renderer) |
| --- | --- |
| Head, hair, beard, neck | `base_body` (static) |
| Torso, vest, kurta, strap, quiver + spare arrows, legs, shoes | `base_body` (static) |
| Bow shoulder + upper arm + sleeve | `bow_upper` (child of bow shoulder node) |
| Bow elbow, forearm skin, grip hand/fingers | `bow_forearm` (child of bow elbow node) |
| Draw shoulder + sleeve bunch | `draw_upper` (child of draw shoulder node) |
| Draw elbow, forearm, rakhi hand | `draw_forearm` (child of draw elbow node) |
| Bow limb | `bow_limb` (child of bow group at grip) |
| Bowstring | `BowController` Graphics only (tips → hand anchor → tips) |
| Nocked arrow | `arrow_figure` (child of bow group; hidden at release) |
| Flying projectile | `ArrowManager` pool (pack sprite), spawned at release |
| Ground shadow | `fx-shadow` ellipse under root |

No region is rendered by two layers. Arm regions are fully excised from
`base_body` and reconstructed there by nearest-character-pixel fill
(vest/kurta/sleeve colours), so when a segment rotates away the body behind
it is opaque clothing, never background.

## 3. Hierarchical rig (current architecture)

```
root (position/scale/recoil)
└─ scaled (uniform rig scale)
   ├─ baseBody (static)
   ├─ bowShoulderNode (at bow shoulder, depth 6)
   │   ├─ bowUpper sprite (origin = shoulder pivot)
   │   └─ bowElbowNode (at elbow offset, relative rotation = Δfore−Δupper)
   │       ├─ bowForearm sprite (origin = elbow pivot)
   │       └─ bowGroup (at grip offset, rotation compensated to aim)
   │           ├─ arrowFigure (nocked arrow, shifts with draw hand)
   │           ├─ bowLimb sprite (origin = grip pivot)
   │           └─ string Graphics (tips + hand-derived centre)
   └─ drawShoulderNode (depth 10 — sibling subtree ordered after bow arm)
       ├─ drawUpper sprite (origin = shoulder pivot)
       └─ drawElbowNode ─ drawForearm sprite (origin = elbow pivot)
```

- Joint angles come from the tested two-segment IK solver (`ArmIK.ts`);
  bend signs are auto-matched to the base illustration elbows at build time.
- `applyPose(aimDelta, wrist, releaseFactor)` is a pure function — no
  accumulated rotations. At zero deltas every node sits at its base offset,
  reproducing the approved pose pixel-for-pixel.
- Bow-grip world position, string centre and arrow shift are derived from
  the same chain (numeric design-space math), so rig, string and projectile
  spawn share one authoritative release point.
- Phaser renders container subtrees as blocks; the bow subtree is ordered
  before the draw subtree. The arms are geographically disjoint except at
  the grip/string, where draw-fist-over-shaft and limb-over-fist ordering
  from the base artwork is preserved by construction order inside the bow
  group (arrow → limb → string) and the draw subtree rendering last.

## 4. Evidence

- Static composite (animation disabled by construction at READY):
  `docs/character/overlay_ready.jpg`, `diff_ready.jpg` (99.86% coverage).
- Anatomy/joints: `docs/character/anatomy_diagram.jpg`, tables in
  `CHARACTER_RIG.md`.
- Animation states: `docs/character/pose_*.jpg` (deterministic composites),
  plus in-game rig-test captures `qa-screenshots/aim_*.png`,
  `rig-bowstring-*.png` at ±24° aim extremes and mid-DRAW/RELEASE.
- Stability: `scripts/rig-stability.mjs` — 100 shots, pose returns exactly
  to reference; shot log shows one projectile per release with bounded
  velocities and single resolution.
- Full gameplay e2e: 20/20; unit tests 71/71.

## 5. Remaining limitations (honest)

- At cone extremes (±40°) inner-elbow wedges of a few pixels can still open
  onto body fill (clothing colours, never background) — sub-perceptual at
  game scale, visible only in extreme close crops.
- The draw sleeve bunch rotates with the draw upper arm; at release
  follow-through it swings a few pixels — bounded by the small wrist deltas.
- Segment caps are flat colour fills at hidden seams; no painted repair
  artwork was added (per restriction: preserve approved artwork).
- Physical-device verification (touch feel, FPS, speakers) still outstanding.

## Pack rebuild (supersedes the base-pose reconstruction rig)

Per instruction, the character is now built **only** from the supplied asset pack (Images/rahul_rig_asset_pack/rahul_rig_asset_pack/*.png, copied to public/assets/rahul-pack/). The previous base-illustration-cut layers (rahul2) were removed from the build. Pack files are used with only two technical cleanups, no redrawn pixels: RGB zeroed where alpha<24 (halo prevention) and removal of disconnected components that belong to neighbouring atlas cells (documented bleed fragments in bow.png / forearm crops).

Hierarchy (unchanged architecture): shoulder node -> elbow node -> forearm sprite; bow group parented to the bow elbow node at the grip offset; string is the single Graphics renderer (pack bowstring.png is a static straight string and cannot flex, so it is not used); nocked arrow and projectile share the pack arrow_projectile.png (single arrow asset, ownership by visibility). Segment native-angle compensations are applied as constant sprite rotations - artwork pixels are never modified at runtime.

Calibration was done by PIL assembly of the pack parts (pack_v13) before porting joints/pivots: bow shoulder (740,548), elbow (845,562), wrist (1000,550), grip (1045,545); draw shoulder (530,540), elbow (695,628), hand (877,550). Bone lengths 106/155.5 and 187/198. Bow grip pivot measured from bow.png alpha (223,488); string tips from limb extremes (top hook (82,48), bottom hook (40,950) sprite px).

Verification: rig-test captures at aim extremes + DRAW/RELEASE (qa-screenshots/aim_*.png) show single string, hand on shaft, clean detachment, no slots/fragments/duplicates; 100-shot stability PASS (exact pose restore); e2e 20/20; unit tests 71/71.


## Placement calibration vs full reference image

Pack assembly was overlaid on the full reference illustration (Images/Rahul Gandhi in Archer Pose.png) with body-aligned scaling (feet + head span). Three calibration rounds corrected: head seated into torso (720,340), torso lowered (580,665), quiver rotated to -30deg and raised behind the shoulder (415,545), spare arrows (445,435), bow grip moved right to (1210,545) with bow base rotation +12deg (pack bow curve differs slightly from the reference bow - residual limb-curve offset of ~20-40 design px at the tips remains and is inherent to the two different bow drawings), draw elbow raised (675,575) with hand anchor (825,500) at the chin. Verification: in-game READY capture vs reference overlay (qa-screenshots/aim_mid.png), extremes (aim_up/aim_down), 100-shot stability PASS, e2e 20/20. Animation, hierarchy and gameplay unchanged by this calibration.


## Final placement calibration (vs full reference image)

Landmarks measured on the full reference illustration were mapped into rig coordinates (head/feet body-span alignment) and iterated against 50% overlays. Final placements: head (720,322), torso (774,674), lower body (705,1063), quiver (530,650,-30deg), spare arrows (520,470,-30deg); bow shoulder (920,513), elbow (1047,537), wrist (1199,494), grip (1238,486); draw shoulder (637,498), elbow (544,525) (behind the torso silhouette, as in the reference), hand (714,488) at the chin anchor. Bone lengths recomputed from these joints (129.2/158.0 and 96.8/174.0). Residual: the pack bow's own curve differs from the reference bow drawing, leaving ~20-40 design-px tip offset; grip/hand/shaft alignment matches. Verified in-game (aim_mid/aim_up_draw captures), 100-shot stability PASS, e2e 20/20.


## Measured placement vs full reference (superimposition)

Manifest read: source_atlas_box values are sprite-sheet cell coordinates (not pose arrangement); trimmed_alpha_bbox checked against sprite pivots. Placement was then measured by superimposing the assembly on the full reference image (body-span aligned) and computing per-component alpha-centroid offsets: head (-9,+27)px [seat down], lower (-2,-24), torso (-10,-3), spare (+32,+42) [applied half], quiver (+6,0), draw_upper (-2,+1), bow_upper (-8,-1), bow_fore (-12,-2), draw_fore (+8,+8). Corrections applied to CharacterLayout (statics, joints, bone lengths recomputed: bow 117.1/158.0, draw 92.0/174.0). Forearm sprites display-scaled x0.854/x0.849 so sprite bone lengths equal joint distances (fist lands on the jaw anchor instead of overshooting forward). Residual: pack bow limb curve vs reference bow drawing differs at the tips (~20-40 design px) - different source artwork, grip/hand/shaft alignment matches.


## Sleeve/hands verification (zoomed crops)

Zoomed rig-test crops of both hands identified two remaining defects, fixed by transform only (no artwork changes): (1) string apex/arrow tail used an assumed draw-fist offset (168,-4) while the measured pinch point in forearm_hand_left alpha is (201,16) after scale - corrected DRAW_FIST_OFFSET, so apex/nock/fingers now coincide at the jaw anchor; (2) bow sleeve cuff flared below the forearm - sleeve display scale 0.42 with -32deg child rotation tucks the cuff behind the forearm at the elbow. Verified in qa-screenshots/aim_mid.png + aim_up_draw.png (READY/DRAW), aim_down_release.png (RELEASE): single string, hand on nock, grip wrapped, clean detachment. 100-shot stability PASS, e2e 20/20.


Sleeve final tuning: bow upper sleeve displayScale 0.50 with -32deg cuff tuck (covers torso shoulder stub, cuff rolled at elbow, no hanging fragment in crops). Draw sleeve 0.68 as before.

