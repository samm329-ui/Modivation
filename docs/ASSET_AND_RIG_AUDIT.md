# Rahul Gandhi Character — Asset Audit, Architecture Decision & Unified Reconstruction Report

**Date:** 2026-12-07  
**Authoritative Original Artwork:** `Images/Rahul Gandhi in Archer Pose.png` (`1313×1198` px, PNG, RGB, no alpha channel, checkerboard `[128,128,128]` / `[191,191,191]` baked into RGB; SHA-256 `37eaca29abcb5b110f1b07a3e91ac12725cd4bd684859bb34b59b9ed44f4a1fe`).

---

## 1. Complete Asset Inventory (Source-to-Runtime Map)

### 1.1 Source & Concept Files (`Images/`)
| File | Dimensions | Format / Mode | Alpha | Checkerboard Baked | Status / Notes |
| --- | --- | --- | --- | --- | --- |
| `Images/Rahul Gandhi in Archer Pose.png` | `1313×1198` | PNG / RGB | No | Yes (exterior + enclosed loops) | **Authoritative approved original** |
| `Images/Final overall look.png` | `1132×1390` | PNG / RGB | No | No | Approved UI + character look concept (uses same illustration) |
| `Images/Background.png` | `941×1672` | PNG / RGB | No | No | Portrait background source |
| `Images/Modi Caricature Orange Balloon.webp` | `1103×1426` | WEBP / RGBA | Yes | No | Target balloon source (`bbox=[21,16,1049,1410]`) |
| `Images/rahul_rig_asset_pack/rahul_rig_asset_pack/atlas_full.png` | `1536×1024` | PNG / RGBA | Yes | No (cutouts) | **AI-generated component sheet — NOT the approved artwork** |
| `Images/rahul_rig_asset_pack/rahul_rig_asset_pack/*.png` | Various | PNG / RGBA | Yes | No | 14 cutouts + `manifest.json` + `README.md` sliced from `atlas_full.png` |

### 1.2 Broken Previous Attempts Found in Repo
1. **Committed `HEAD` (`public/assets/rahul2/` — deleted in working tree):**
   - `base_body.png` (`1111×1088`), `bow_upper.png` (`272×143`), `bow_forearm.png` (`353×169`), `draw_upper.png` (`375×165`), `draw_forearm.png` (`279×144`), `bow_limb.png` (`298×933`), `arrow_figure.png` (`804×124`), `recon_ready.png` (`1313×1198`).
   - **Defects observed visually:** `base_body.png` retained the baked-in bowstring, a floating black/grey arrowhead fragment on the right, and nearest-pixel collar/beard stripes; `draw_upper.png` and `draw_forearm.png` duplicated the entire bare forearm and rakhi bracelet; `bow_upper.png` and `bow_forearm.png` retained arrow shaft slivers; `arrow_figure.png` was an `804×124` strip containing the arrow **plus** the bow sleeve, bow forearm, thumb, and vest shoulder.
2. **Uncommitted Working Tree (`public/assets/rahul-pack/` + `public/assets/rahul/arrow_projectile.png`):**
   - Copied & connected-component-cleaned from `Images/rahul_rig_asset_pack/rahul_rig_asset_pack/*.png` (`atlas_full.png`), NOT from `Images/Rahul Gandhi in Archer Pose.png`.
   - **Defects observed visually (`qa-screenshots/03-gameplay.png`, `aim_mid.png` prior to fix):** Wrong head/face/beard/bow/arrow; `torso_vest_kurta.png` (`409×528`) had an open grey-white armhole facing the camera; `upper_sleeve_right.png` (`154×273`) scaled to `0.5` and rotated `-32°` left `forearm_hand_right.png` (`320×219`) floating detached in mid-air; `upper_sleeve_left.png` + `forearm_hand_left.png` sat overlapping Rahul's cheek and beard; `arrow_projectile.png` (`609×89`) was dark steel-grey instead of the original warm-brown wooden arrow.

### 1.3 New Authoritative Runtime Assets (`public/assets/rahul-unified/`)
| Asset Path | Dimensions | Format / Mode | Alpha | Nontransparent BBox | Origin / Pivot | Runtime Consumer |
| --- | --- | --- | --- | --- | --- | --- |
| `public/assets/rahul-unified/rahul_character.png` | `1313×1198` | PNG / RGBA | Yes | `[113, 0, 1068, 1197]` | `(0, 0)` aligned to `DESIGN_ANCHOR=(113, 1197)` | `BootScene.ts` (`rahul-character`) → `RahulRig.ts` |
| `public/assets/rahul-unified/rahul_arrow.png` | `706×75` | PNG / RGBA | Yes | `[4, 4, 701, 70]` | Nock `(7, 37.5)` (`0°` horizontal, straightened from `-3.234°`) | `BootScene.ts` (`rahul-arrow`) → `BowController.ts` & `ArrowManager.ts` |
| `public/assets/rahul-unified/rahul_draw_fingers_fg.png` | `74×54` | PNG / RGBA | Yes | Full patch | Canvas offset `(490, 390)` on `1313×1198` | `BootScene.ts` (`rahul-fingers-fg`) → `RahulRig.ts` |
| `public/assets/rahul-unified/manifest.json` | — | JSON | — | — | Exact source SHA-256 & all design-px anchors | Reference specification |

*(Original files in `Images/` were not modified or overwritten.)*

---

## 2. Root Cause of the Anatomical Distortion

1. **Source mismatch (`rahul-pack`):** The active rig prior to this fix discarded the approved `1313×1198` illustration and assembled `atlas_full.png` cutouts designed as independent front-facing vest/sleeve/arm drawings. Scaling `upper_sleeve_right` down (`0.50`) and rotating `-32°` severed the bow arm from the shoulder, exposed an empty vest armhole, and placed the drawing arm across the face/beard.
2. **Missing hidden anatomy (`rahul2`):** Slicing the single flattened `1313×1198` composition into separate upper arms, forearms, and torso cannot create occluded anatomy (kurta collar behind the drawing hand, neck/beard behind the wrist, waistcoat shoulder/armhole under the sleeves, bow riser behind fingers). Rotating flat cutouts around 2D pivots inevitably opened seams, exposed nearest-pixel smears, or duplicated forearm/weapon pixels.
3. **Weapon pixel baking:** Both previous attempts left bowstring and arrow pixels baked into body/arm layers, producing double bowstrings and permanent phantom arrows.

---

## 3. Architecture Evaluation & Recommendation (Section 7 & Section 14)

| Criterion | Approach A — Unified Character (Recommended) | Approach B — Articulated Rig |
| --- | --- | --- |
| Preserves approved `1313×1198` artwork | **100% pixel-faithful** (`98.90%` alpha coverage; `2.33%` diff strictly from removed/re-rendered bowstring & arrow) | Requires repainting hidden collar, waistcoat armholes, full sleeves, and hand overlaps |
| Shoulder / elbow / sleeve continuity | **Zero seams, zero gaps, zero duplicate limbs** | High risk of sleeve/collar tearing under foreshortened 2D arm poses |
| Bowstring & arrow ownership | **1 dynamic Graphics bowstring + 1 authoritative arrow asset** | Same, plus complex local/world transform coupling |
| Gameplay fit (`Modi Promise Pop`) | Ideal for simple mobile-first & desktop tap-to-shoot arcade loop | Over-engineered for the game's scope and unsupported by flat source art |

**Decision:** **Approach A (Unified Character + Reconstructed Dynamic Bowstring & Single Authoritative Arrow)** is selected and implemented.

---

## 4. Component Ownership, Anchors & Draw Order

- **Canvas:** `1313×1198` px (`DESIGN_ANCHOR = (113, 1197)`, `BASE_PIVOT = (550, 1195)`).
- **Draw Order inside `RahulRig.bodyPivot`:**
  1. `characterImg` (`rahul-character`, `1313×1198`) — complete kneeling Rahul + bow + quiver with checkerboard, baked bowstring, and baked arrow removed and occluded crossings reconstructed.
  2. `bow.group` (`BowController`):
     - `stringGfx` — single `Phaser.GameObjects.Graphics` line (`5 px`, `0x2d1608`) from `BOW_TIP_TOP (814, 78)` → dynamic vertex → `BOW_TIP_BOTTOM (832, 880)`, snapping to `STRING_REST (823, 479)` on release.
     - `arrowImg` — single nocked `rahul-arrow` (`origin=(7/706, 37.5/75)`) anchored at `DRAW_HAND_READY (556, 413.9)` at `ARROW_NATIVE_ANGLE (-3.234°)`, tilting subtly (`clamp(aimDelta * 0.12, ±0.075 rad)`) around the pinch point without ever detaching from the fingers, and hidden (`setNockedVisible(false)`) at `RELEASE`.
  3. `fingersFgImg` (`rahul-fingers-fg`, `74×54` at `(490, 390)`) — pinching thumb/fingers rendered in front of the nock and bowstring vertex.
- **Projectile (`ArrowManager.ts`):** Spawns pooled `"rahul-arrow"` (`706×75`) from `getReleasePoint(aim)` (`BOW_ARROW_REST = (996, 389)` + `130 * s` along aim) at the exact `RELEASE` transition.

---

## 5. Visual Validation & Regression Test Results

### 5.1 Static Composite Validation (`docs/character/unified_validation/`)
- **Test 1 (`test1_side_by_side.png`):** Original `1313×1198` vs reconstructed `READY` composite — silhouette, face, clothing, sleeves, hands, quiver, bow, and arrow match.
- **Test 2 (`test2_alpha_backgrounds.png`):** Character (without dynamic string/arrow) inspected over White, Black, Magenta, and Green — zero checkerboard remnants (exterior, quiver gaps, enclosed loops), zero background holes in body/knee/waistcoat.
- **Test 3 (`test3_overlay_50pct.png`):** 50% overlay confirms exact registration of shoulders, sleeves, waistcoat, hands, and bow.
- **Test 4 (`test4_pixel_diff.png`):** Entire character body is zero-diff (`98.90%` alpha coverage; `2.33%` major diff strictly on separated string/arrow pixels).
- **Test 5 (`test5_silhouette.png`):** Complete silhouette preserved.

### 5.2 Runtime & Automated Verification (run after final code edit)
- **Unit tests (`npm test`):** **80/80 passed** across 10 test files (`vitest run`).
- **Typecheck & build (`npm run build`):** `tsc --noEmit && vite build` exited 0 (`dist/` built cleanly).
- **100-shot rig stability (`node scripts/rig-stability.mjs`):** **PASS** — pose returns deterministically to exact reference (`aim=0`, `wrist=ready`, `release=0`); `page errors: none`.
- **Desktop & mobile runtime capture:** Verified live gameplay (`READY` and `RELEASE` states with nocked arrow hidden) at desktop (`1280×800`) and mobile (`390×844`) viewports with zero console/page errors and zero jaw/chin/thumb distortion.

### 5.3 Desktop Jaw / Beard Regression Fix (Addendum)
- **Symptom:** A dark vertical smear / blocky cutout appeared along Rahul's jaw, beard underside, and drawing thumb on desktop viewports (where `characterCanvasFrac: 0.54` renders the character larger, especially noticeable during `RELEASE` when the nocked arrow hides).
- **Root Cause:** Commit `35f3171` manually smeared pixels below the jaw (`[526, 315, 642, 423]`) over an earlier `f_poly` cutout (`293accc`) that had clipped the bottom of the beard and thumb.
- **Fix:** Regenerated `rahul_character.png`, `rahul_arrow.png`, `rahul_draw_fingers_fg.png`, and `manifest.json` cleanly from authoritative `Images/Rahul Gandhi in Archer Pose.png` with explicit jaw/beard contour protection, complete thumb preservation, clean upper-string inpainting across the beard, and dark-waistcoat-only reconstruction behind the fletching. Updated `CharacterLayout.ts` and `ArrowManager.ts` to match the updated `706×75` arrow and `(556, 413.9)` pinch anchor.

---

## 6. Remaining Limitations

1. **No independent arm aiming:** Because the character uses Approach A (unified illustration), Rahul's bow arm does not swing ±40° up/down independently of his torso; the nocked arrow tilts subtly (`±0.075 rad`) around the drawing-hand nock while the ballistic projectile launches along the full aimed trajectory. Full ±40° arm articulation would require commissioning layered source illustration art with painted hidden torso, collar, and sleeve geometry.
2. **Legacy uncommitted files:** `public/assets/rahul-pack/` remains untracked on disk from the prior pass and `public/assets/rahul2/` is deleted in git working tree; no git commit/push was made (awaiting user approval).
3. **Physical mobile device check:** Verified via Playwright mobile viewport (`390×844`), not yet tested on physical iOS/Android hardware.
