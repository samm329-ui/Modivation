import Phaser from "phaser";
import {
  AIM_MAX,
  AIM_MIN,
  ARROW_NATIVE_ANGLE,
  BASE_PIVOT,
  BOW_ARROW_REST,
  BOW_GRIP,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DESIGN_ANCHOR,
  DESIGN_CONTENT,
  DRAW_HAND_PULLED,
  DRAW_HAND_READY,
  FINGERS_FG,
  type Joint,
} from "./CharacterLayout";
import { BowController } from "./BowController";
import { clampAimAngle } from "../systems/ArmIK";
import {
  getCompositionProfile,
  type CompositionProfile,
} from "../systems/Composition";

export interface Pose {
  aimDelta: number;
  /** Draw-hand vertex in design coords (animator pose.wx/wy semantics). */
  hand: Joint;
  releaseFactor: number; // 0 = string at draw hand, 1 = string snapped to rest
}

/**
 * Unified character rig (Approach A — see docs/RIG_AUDIT.md).
 *
 * Preserves 100% of the approved original 1313×1198 illustration without
 * joint separation, floating limbs, or duplicate body parts:
 *
 *   root (position & recoil)
 *   └─ scaled (uniform viewport scale)
 *      ├─ bodyPivot (subtle cohesive idle breathing & draw brace)
 *      │  ├─ characterImg (rahul-character, 1313×1198, baked arrow/string removed)
 *      │  ├─ bow.group (single dynamic bowstring + single nocked arrow)
 *      │  └─ fingersFgImg (drawing hand pinching fingers in front of nock/string)
 *
 * `applyPose` is a pure deterministic function of (aimDelta, hand, releaseFactor),
 * so repeated shots never accumulate transform drift.
 */
export class RahulRig {
  readonly root: Phaser.GameObjects.Container;
  private scaled: Phaser.GameObjects.Container;
  private bodyPivot: Phaser.GameObjects.Container;
  private characterImg: Phaser.GameObjects.Image;
  private fingersFgImg: Phaser.GameObjects.Image;
  readonly bowGroup: Phaser.GameObjects.Container;
  readonly bow: BowController;

  private pose: Pose = {
    aimDelta: 0,
    hand: { ...DRAW_HAND_READY },
    releaseFactor: 0,
  };
  private breathPhaseScaleY = 1;
  private breathPhaseScaleX = 1;
  scaleFactor = 1;
  spawnSafeX = 0;
  private anchorX = 0;
  private anchorY = 0;
  /** Active responsive composition profile (see Composition.ts). */
  composition: CompositionProfile = getCompositionProfile(1280, 800);

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(20);
    this.scaled = scene.add.container(0, 0);
    this.root.add(this.scaled);

    // Pivot container at the kneeling base so idle breathing & draw brace stay grounded.
    const pivotLocalX = BASE_PIVOT.x - DESIGN_ANCHOR.x;
    const pivotLocalY = BASE_PIVOT.y - DESIGN_ANCHOR.y;
    this.bodyPivot = scene.add.container(pivotLocalX, pivotLocalY);
    this.scaled.add(this.bodyPivot);

    // Character canvas placed so top-left (0,0) aligns with (-DESIGN_ANCHOR.x, -DESIGN_ANCHOR.y)
    // relative to `scaled` (offset by -pivotLocal inside bodyPivot).
    this.characterImg = scene.add
      .image(-pivotLocalX - DESIGN_ANCHOR.x, -pivotLocalY - DESIGN_ANCHOR.y, "rahul-character")
      .setOrigin(0, 0)
      .setDisplaySize(CANVAS_WIDTH, CANVAS_HEIGHT);
    this.bodyPivot.add(this.characterImg);

    // Bow overlay container positioned so its origin corresponds to `scaled` origin (DESIGN_ANCHOR).
    this.bow = new BowController(scene);
    this.bowGroup = this.bow.group;
    this.bowGroup.setPosition(-pivotLocalX, -pivotLocalY);
    this.bodyPivot.add(this.bowGroup);

    // Foreground pinching fingers over the arrow nock and bowstring vertex.
    this.fingersFgImg = scene.add
      .image(
        -pivotLocalX + FINGERS_FG.x - DESIGN_ANCHOR.x,
        -pivotLocalY + FINGERS_FG.y - DESIGN_ANCHOR.y,
        FINGERS_FG.texture,
      )
      .setOrigin(0, 0)
      .setDisplaySize(FINGERS_FG.width, FINGERS_FG.height);
    this.bodyPivot.add(this.fingersFgImg);

    this.applyPose(this.pose);
  }

  /** Pure pose evaluation: updates bowstring tension, nocked arrow angle, and cohesive draw brace. */
  applyPose(pose: Pose): void {
    this.pose = {
      aimDelta: pose.aimDelta,
      hand: { ...pose.hand },
      releaseFactor: pose.releaseFactor,
    };
    const { aimDelta, hand, releaseFactor } = this.pose;

    // Subtle cohesive brace backward during draw (0..1 derived from hand pull), zero joint tearing.
    const pullSpan = Math.max(1, DRAW_HAND_READY.x - DRAW_HAND_PULLED.x);
    const drawT = Phaser.Math.Clamp((DRAW_HAND_READY.x - hand.x) / pullSpan, 0, 1);
    const braceRot = -0.012 * drawT * (1 - releaseFactor);
    this.bodyPivot.setRotation(braceRot);

    // Subtle aim tilt of the nocked arrow around the drawing hand nock (never detaches from fingers).
    const arrowTilt = Phaser.Math.Clamp(aimDelta * 0.12, -0.075, 0.075);
    this.bow.setArrowPose(hand, ARROW_NATIVE_ANGLE + arrowTilt);
    this.bow.setStringVertex(hand, releaseFactor);
  }

  /** Compatibility shim: 0..1 draw amount (READY -> pulled) at current aim. */
  setDrawAmount(amount: number): void {
    const hand = {
      x: DRAW_HAND_READY.x + (DRAW_HAND_PULLED.x - DRAW_HAND_READY.x) * amount,
      y: DRAW_HAND_READY.y + (DRAW_HAND_PULLED.y - DRAW_HAND_READY.y) * amount,
    };
    this.applyPose({ aimDelta: this.pose.aimDelta, hand, releaseFactor: 0 });
  }

  setAimAngle(angle: number): void {
    this.applyPose({ ...this.pose, aimDelta: clampAimAngle(angle, AIM_MIN, AIM_MAX) });
  }

  getAimDelta(): number {
    return this.pose.aimDelta;
  }

  setNockedVisible(visible: boolean): void {
    this.bow.setNockedVisible(visible);
  }

  // --------------------------------------------------------------- geometry
  getBowGripWorld(out = new Phaser.Math.Vector2()): Phaser.Math.Vector2 {
    const w = this.designToWorld(BOW_GRIP);
    out.set(w.x, w.y);
    return out;
  }

  getReleasePoint(angle: number, out = new Phaser.Math.Vector2()): Phaser.Math.Vector2 {
    const rest = this.designToWorld(BOW_ARROW_REST);
    const ahead = 65 * this.scaleFactor;
    out.set(rest.x + Math.cos(angle) * ahead, rest.y + Math.sin(angle) * ahead);
    return out;
  }

  aimDeltaFor(worldX: number, worldY: number): number {
    const grip = this.designToWorld(BOW_GRIP);
    return clampAimAngle(Math.atan2(worldY - grip.y, worldX - grip.x), AIM_MIN, AIM_MAX);
  }

  aimAngleTo(targetX: number, targetY: number): number {
    return this.aimDeltaFor(targetX, targetY);
  }

  designToWorld(p: Joint): Joint {
    return {
      x: this.root.x + (p.x - DESIGN_ANCHOR.x) * this.scaleFactor,
      y: this.root.y + (p.y - DESIGN_ANCHOR.y) * this.scaleFactor,
    };
  }

  // ---------------------------------------------------------------- layout
  /**
   * Responsive composition (mobile-first profiles in Composition.ts).
   * The whole hierarchical rig scales uniformly — body parts are never
   * stretched independently. The character is anchored to the bottom-left
   * of the gameplay viewport (canvas below the HUD), feet inside the
   * visible area, with fit clamps guaranteeing the bow (top tip and right
   * extreme) never crops and never reaches into the HUD strip.
   */
  layout(viewWidth: number, viewHeight: number, hudBottomPx = 0): void {
    const profile = getCompositionProfile(viewWidth, viewHeight);
    this.composition = profile;
    const gameplayHeight = Math.max(180, viewHeight - Math.max(0, hudBottomPx));

    // Target scale from the profile's character-height fraction.
    let s = (gameplayHeight * profile.characterCanvasFrac) / DESIGN_CONTENT.height;

    const x = viewWidth * profile.offsetXFrac;
    const isPortraitPhone =
      profile.name === "narrow-mobile" ||
      profile.name === "standard-mobile" ||
      profile.name === "large-mobile";
    const bottomMargin = isPortraitPhone
      ? Phaser.Math.Clamp(gameplayHeight * profile.bottomMarginFrac, 12, 18)
      : gameplayHeight * profile.bottomMarginFrac;
    const y = viewHeight - bottomMargin;

    // Fit clamp (width): complete character+bow+quiver stays inside profile maxWidthFrac & viewport.
    const contentRight = 1069; // bow-tip extreme in design coords
    const maxByViewportWidth = (viewWidth - x - 6) / (contentRight - DESIGN_ANCHOR.x);
    const maxByProfileWidth = (viewWidth * profile.maxWidthFrac) / DESIGN_CONTENT.width;
    // Fit clamp (top): bow top tip stays below the HUD strip.
    const bowTopRise = 1197 - 78; // anchor to top bow tip, design px
    const maxByTop = (y - Math.max(0, hudBottomPx) - 4) / bowTopRise;
    s = Math.min(
      s,
      Math.max(0.06, maxByViewportWidth),
      Math.max(0.06, maxByProfileWidth),
      Math.max(0.06, maxByTop),
    );
    s = Math.min(0.62, Math.max(0.06, s));

    this.scaleFactor = s;
    this.scaled.setScale(s);
    this.anchorX = x;
    this.anchorY = y;
    this.root.setPosition(x, y);
    this.spawnSafeX = x + (BOW_GRIP.x - DESIGN_ANCHOR.x) * s;
    this.applyPose(this.pose);
  }

  /** Subtle cohesive breathing idle around the grounded kneeling base. */
  idleTick(timeMs: number): void {
    const breath = Math.sin(timeMs * 0.0022);
    this.breathPhaseScaleY = 1 + breath * 0.0045;
    this.breathPhaseScaleX = 1 - breath * 0.002;
    this.bodyPivot.setScale(this.breathPhaseScaleX, this.breathPhaseScaleY);
  }

  recoil(scene: Phaser.Scene): void {
    scene.tweens.killTweensOf(this.root);
    this.root.setPosition(this.anchorX, this.anchorY);
    scene.tweens.add({
      targets: this.root,
      x: this.anchorX - 6 * this.scaleFactor,
      duration: 60,
      yoyo: true,
      ease: "Quad.easeOut",
      onComplete: () => this.root.setPosition(this.anchorX, this.anchorY),
    });
  }

  poseSnapshot(): { aimDelta: number; wrist: Joint; releaseFactor: number } {
    return {
      aimDelta: this.pose.aimDelta,
      wrist: { ...this.pose.hand },
      releaseFactor: this.pose.releaseFactor,
    };
  }

  destroy(): void {
    this.root.destroy(true);
  }
}
