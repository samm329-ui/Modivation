# Rahul Character Rig — Assets, Assembly & Limitations

Option B (layered 2D rig) as specified: Rahul is assembled from independent
transparent PNG layers in a Phaser container hierarchy and animated
programmatically — no regenerated/flattened character art.

## 1. Source assets (supplied)

Originals live locally in `Images/` (gitignored): `Rahul Gandhi in Archer
Pose.png` (reference), `rahul_rig_asset_pack.zip`, `Modi Caricature Orange
Balloon.webp`, `Background.png`, `Final overall look.png` (layout concept).
The ZIP contains RGBA cutouts plus `atlas_full.png` (visual reference only —
its checkerboard is baked into RGB and it is **never** used at runtime) and a
`manifest.json` with per-part sizes/atlas boxes.

| Runtime texture | Source file | Size (px) | Role |
| --- | --- | --- | --- |
| `rahul-head` | `head_neck.png` | 308×369 | Head/hair/beard/neck |
| `rahul-torso` | `torso_vest_kurta.png` | 409×528 | Vest + kurta torso (anchor) |
| `rahul-sleeve-left` | `upper_sleeve_left.png` | 227×262 | Draw-arm upper sleeve |
| `rahul-sleeve-right` | `upper_sleeve_right.png` | 154×273 | Bow-arm upper sleeve |
| `rahul-forearm-left` | `forearm_hand_left.png` | 351×241 | Draw forearm + mandala-hand (rakhi) |
| `rahul-forearm-right` | `forearm_hand_right.png` | 320×219 | Bow forearm + gripping fist |
| `rahul-lower` | `lower_body_kneeling.png` | 558×426 | Kneeling legs/clothing |
| `rahul-bow` | `bow.png` | 282×977 | Bow (independent) |
| `rahul-arrow` | `arrow_projectile.png` | 609×89 | Flying + nocked arrow |
| `rahul-quiver` | `quiver.png` | 195×401 | Back quiver |
| `rahul-spare-arrows` | `spare_arrows.png` | 196×338 | Spare arrows in quiver |
| — (procedural) | `bowstring.png` not used at runtime | 54×862 | String is drawn as flexing Graphics (see §4) |

Unused spares (`hand_fist_spare*.png`, `hand_open_spare.png`, `bowstring.png`)
are deliberately excluded from `public/assets/` to keep payload small; they
remain in the local source ZIP.

## 2. Asset cleaning (what was wrong and what was done)

Inspection (PIL/NumPy) found two classes of defects in the supplied cutouts:

1. **Alpha-0 RGB junk.** Some PNG/WebP files carry meaningless RGB under
   transparent pixels (e.g. the balloon WebP has red/black artefact blocks
   with alpha 0). Viewers that ignore alpha show garbage; browsers that
   premultiply can halo. **Fix:** zero RGB where alpha < 24.
2. **Cutout bleed.** Several part crops overlap neighbouring atlas items, so
   parts contain fragments of other parts (a stray open hand inside
   `forearm_hand_left.png`'s crop, a sleeve crescent + hand inside
   `bow.png`'s crop, etc. — visible as floating fragments in early composite
   v1–v3). **Fix:** keep only the legitimate connected alpha components per
   part (largest component for bow/forearms; top components for the three
   separate spare arrows; largest for torso/lower body).

After cleaning, composites v4–v5 assemble cleanly with no floating fragments
(kept as QA evidence during development; final in-game result is visible in
`qa-screenshots/`).

The balloon was additionally cropped to its true alpha bounding box
(777×1388) and re-encoded as a 44 KB WebP (448×800) — the red/black blocks in
the source WebP were alpha-0 RGB junk, not part of the artwork.

The background (`Background.png`, 941×1672) was re-encoded as a 154 KB JPG
for web delivery, cover-fit at runtime.

**Processed runtime assets are committed under `public/assets/`; the
originals in `Images/` are not modified and not committed.**

## 3. Assembly & calibrated layout

Coordinates were calibrated by compositing the cleaned parts at natural size
in PIL (1500×1250 canvas), inspecting renders, and iterating (v1 → v5)
before porting numbers to `src/game/character/CharacterLayout.ts`.
Final layout (design units, Phaser clockwise-positive rotations):

| Part | Centre (x, y) | Rot | Scale |
| --- | --- | --- | --- |
| spare arrows | (360, 475) | −14° | 1.0 |
| quiver | (315, 615) | −14° | 1.0 |
| lower body | (560, 1010) | 0° | 1.0 |
| torso | (600, 620) | 0° | 1.0 |
| sleeve left (draw upper) | (570, 560) | +55° | 0.95 |
| forearm left (draw hand) | (748, 588) | −3° | 1.0 |
| head | (655, 325) | +4° | 1.0 |
| sleeve right (bow upper) | (770, 580) | +68° | 0.9 |
| forearm right (bow hand) | (935, 600) | −4° | 1.0 |
| bow (grip pivot) | (1005, 600) | +5° | 1.0 |
| nocked arrow | grip + (40, 5) | aim dir | 0.85 |

Render order (back → front): spare arrows → quiver → lower body → torso →
draw sleeve → draw forearm → head → bow sleeve → **aim group** (bow forearm,
bow, string, nocked arrow). The aim group pivots at the bow grip (1005, 600),
so the gripping fist stays on the bow while the group rotates to aim.
The draw group (sleeve+forearm) translates backwards during DRAW.

Rig scaling: uniform scale `s = clamp(min(0.46·h/1090, 0.62·w/1115), 0.12, 0.62)`
with the design anchor (195, 1195) pinned to the screen's bottom-left —
parts are never stretched non-uniformly. `spawnSafeX` (bow tip + 60 px)
feeds the balloon spawner so targets never appear under/behind Rahul.

## 4. Animation system

`RahulAnimator` implements READY → DRAW → RELEASE → RECOVER with a 4-deep
shot queue (rapid taps never fight over transforms):

- **READY:** nocked arrow visible; subtle breathing (torso scale ±0.6%,
  head bob ±1.6 design px) — always returns to the exact base pose.
- **DRAW (~150 ms):** aim group rotates to the clamped target angle
  (cone −0.98…+0.52 rad ≈ −56°…+30°; `ArmIK.clampAimAngle`), draw arm +
  string centre pull back (58 → 154 design px), bowstring flexes via
  `BowController` Graphics between the rotated bow tips.
- **RELEASE:** string snaps (60 ms), nocked arrow hides, projectile spawns,
  rig recoils ~7·s px and returns.
- **RECOVER (~170 ms):** aim returns toward READY angle, next arrow nocks.

The bowstring is **procedural Graphics**, not the `bowstring.png` sprite —
a sprite cannot stretch between moving tips. String endpoints are derived
from the bow's calibrated tip offsets rotated by the bow's base rotation.

`ArmIK.ts` contains a tested two-joint IK solver (reach clamping, stable
bend sign) plus angle helpers. It is unit-tested and used for aim clamping;
see Limitations for why full IK posing of the cutouts is intentionally not
forced.

Verify any pose with the rig test: `?rigtest=1` (pointer aims, click/Space shoots).

## 5. Known limitations (honest list)

1. **Starter cutouts, not a finished skeletal rig.** Parts were sliced from a
   flattened illustration; anatomy hidden under overlapping arms/bow was
   never reconstructed. Rotating limbs far from the reference pose can expose
   gaps at shoulders/elbows. The rig therefore **preserves the reference
   pose** and animates within small, safe ranges (aim cone, draw translation,
   breathing, recoil) — exactly the QA spec's guidance ("do not force poses
   the artwork cannot support").
2. **Forearm+hand are combined modules.** No independent wrist articulation;
   spare hand poses exist but are unused in v1.
3. **Bow-arm sleeve is static** while the forearm rotates with the aim group;
   at cone extremes the elbow overlap is small but visible on close inspection.
4. **Balloon asset** needed alpha-junk cleanup (done); fine edge halo was
   removed by zeroing low-alpha RGB.
5. **No joint-gap repair artwork** has been painted yet. If wider aiming or
   IK-driven arms are wanted later, the hidden anatomy must be reconstructed
   first (see QA defect BUG-001 in QA_TEST_PLAN.md) — stretching PNGs to hide
   gaps is explicitly not done.

## 6. Replacing/upgrading art later

Swap files in `public/assets/rahul/` keeping texture keys and approximate
proportions; adjust `CharacterLayout.ts` numbers; re-run `?rigtest=1` and
`npm run test:e2e` screenshots. Game logic does not depend on pixel values.

---

## Reconstruction pass (supersedes the layout in sections 3-5 above)

The fragment-composite rig (v1-v11) was replaced by a reconstruction cut from the single base illustration (Images/Rahul Gandhi in Archer Pose.png). Checkerboard was removed with a saturation/lightness mask (bg squares sat<=6, light 100-215; kurta preserved), giving one coherent 1313x1198 figure. Layers were cut along anatomical seams; vacated torso areas were reconstructed by nearest-character-pixel fill (dist-capped); joint caps cover seam wedges. Runtime assets live in public/assets/rahul2/.

### Overlay validation (reconstruction vs original, READY pose)

Superimposed pixel diff (see character/diff_ready.jpg and character/overlay_ready.jpg):

| Metric | Result |
| --- | --- |
| Alpha coverage | 538,349 / 538,927 px (**99.89%**) |
| Extra pixels in reconstruction | **0** |
| RGB-differing pixels in overlap | 859 (0.16%, string-crossing seam fills at beard/grip) |
| Residual missing | 578 px (0.11%) at the grip/riser left edge - covered by hand+fingers at game scale |

Iterations: v1 fragment composite 1.21% missing (limb edges/arrowhead) -> measured bow centreline rescan -> 0.58% -> tip discs + grip widening -> **0.11%**.

### Anatomy & joints (design = base-image pixels)

| Joint | Coordinates |
| --- | --- |
| Neck | (505, 415) |
| Draw shoulder / elbow / wrist / hand | (430,445) / (335,472) / (470,440) / (508,434) |
| Bow shoulder / elbow / wrist / hand | (720,460) / (850,485) / (1005,445) / (1042,432) |
| Grip | (1045, 432) |
| Bow tips (string attach) | top (802, 98), bottom (838, 968) |
| Bone lengths | bow upper 132.4, bow forearm 160.1, draw upper 98.8, draw forearm 138.7 |

See character/anatomy_diagram.jpg. Both arms are two-segment IK chains (ArmIK solver, bend sign auto-matched to the base elbows); bow wrist/grip rotate about the bow shoulder by the aim delta; draw wrist targets are READY (470,440) -> PULLED (454,437) -> RELEASED (488,450). Bowstring centre is hand-derived while drawn and snaps to the tip-midpoint rest centre on release. Pose is a pure function of (aim, wrist, release) - no accumulated rotations.

### Layer inventory (public/assets/rahul2/)

| Texture | Pivot (px in sprite) | Origin joint |
| --- | --- | --- |
| base_body.png (1111x1088 @ offset 91,110) | - (static) | head/torso/vest/legs/quiver |
| bow_upper.png (272x143) | (62,62) | bow shoulder |
| bow_forearm.png (353x169) | (58,111) | bow elbow (+hand at grip) |
| draw_upper.png (375x165) | (314,57) | draw shoulder (+sleeve bunch) |
| draw_forearm.png (279x144) | (57,86) | draw elbow (+hand at string) |
| bow_limb.png (298x933) | (267,432) | grip |
| arrow_figure.png (804x124) | (599,83) | grip (nocked arrow, shifts with draw) |

### Pose evidence

- READY / DRAW / RELEASE / RECOVER composites: character/pose_ready.jpg, pose_draw.jpg, pose_release.jpg, pose_recover.jpg (deterministic IK mirror of the Phaser rig).
- In-game rig-test captures: qa-screenshots/rig-ready.png, rig-draw.png, rig-release.png.
- Stability (scripts/rig-stability.mjs): 100 consecutive shots at varied targets - animator pose returned EXACTLY to reference (aim=0, wrist=(470,440), release=0), READY screenshot pixel-diff vs start: 16 of 218,400 px (test-target lag only).

### Known residuals

- Grip/riser left-edge 578px (0.11%) from the overlay diff - visually covered by fingers/limb overlap at game scale.
- At aim extremes (+-40 deg cone) seam wedges at shoulders/elbows can open a few pixels; joint caps minimise this. The draw sleeve bunch swings slightly in RELEASE/RECOVER (brief, small wrist deltas by design).
- Bowstring is procedural Graphics (by design); the base illustration string pixels were excluded from layers.


> **Update:** the rig was rebuilt on the supplied asset-pack PNGs (public/assets/rahul-pack/) with a hierarchical shoulder->elbow rig. See RIG_AUDIT.md (Pack rebuild section) - it supersedes the layer layout described earlier in this document.

