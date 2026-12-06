import Phaser from "phaser";
import {
  BASE_BODY,
  BOW_ELBOW,
  BOW_FOREARM,
  BOW_GRIP,
  BOW_LIMB,
  BOW_SHOULDER,
  BOW_UPPER,
  BOW_WRIST,
  BONE_LENGTHS,
  DESIGN_ANCHOR,
  DESIGN_CONTENT,
  DRAW_ELBOW,
  DRAW_FOREARM,
  DRAW_HAND,
  DRAW_SHOULDER,
  DRAW_UPPER,
  DRAW_WRIST,
  DRAW_WRIST_PULLED,
  DRAW_WRIST_READY,
  STRING_REST_LOCAL,
  AIM_MIN,
  AIM_MAX,
  type Joint,
  type SegmentSpec,
} from "./CharacterLayout";
import { BowController } from "./BowController";
import { solveTwoJointIK, clampAimAngle } from "../systems/ArmIK";

interface Pose {
  aimDelta: number;
  wrist: Joint;
  releaseFactor: number; // 0 = string on hand (drawn), 1 = string at rest
}

function rot(p: Joint, c: Joint, a: number): Joint {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return {
    x: c.x + (p.x - c.x) * cos - (p.y - c.y) * sin,
    y: c.y + (p.x - c.x) * sin + (p.y - c.y) * cos,
  };
}

function pickBend(
  shoulder: Joint, wrist: Joint, elbowBase: Joint, l1: number, l2: number,
): 1 | -1 {
  let best: 1 | -1 = 1;
  let bestErr = Infinity;
  for (const sign of [1, -1] as const) {
    const sol = solveTwoJointIK(shoulder, wrist, l1, l2, sign);
    const err = Math.hypot(sol.elbow.x - elbowBase.x, sol.elbow.y - elbowBase.y);
    if (err < bestErr) {
      bestErr = err;
      best = sign;
    }
  }
  return best;
}

/**
 * Reconstructed Rahul rig (correction pass — see docs/CHARACTER_RIG.md).
 *
 * Layers cut from the single base illustration reassemble pixel-perfectly at
 * the reference pose. Both arms are two-segment IK chains with true pivots:
 *   bow arm:  shoulder → bowUpper → elbow → bowForearm(+hand) at the grip
 *   draw arm: shoulder → drawUpper → elbow → drawForearm(+hand) at the string
 * `applyPose` is a pure function of (aimDelta, draw wrist target, release
 * factor) — no accumulated rotations, so the character always returns to
 * exactly the reference pose.
 */
export class RahulRig {
  readonly root: Phaser.GameObjects.Container;
  private scaled: Phaser.GameObjects.Container;
  readonly bowGroup: Phaser.GameObjects.Container;
  readonly bow: BowController;
  private bowUpperImg: Phaser.GameObjects.Image;
  private bowForeImg: Phaser.GameObjects.Image;
  private drawUpperImg: Phaser.GameObjects.Image;
  private drawForeImg: Phaser.GameObjects.Image;

  private readonly bendBow: 1 | -1;
  private readonly bendDraw: 1 | -1;
  private readonly baseBowUpperAngle: number;
  private readonly baseBowForeAngle: number;
  private readonly baseDrawUpperAngle: number;
  private readonly baseDrawForeAngle: number;

  private pose: Pose = { aimDelta: 0, wrist: { ...DRAW_WRIST_READY }, releaseFactor: 0 };
  scaleFactor = 1;
  /** Screen-space x of the grip (informational; spawning uses the cone). */
  spawnSafeX = 0;

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(20);
    this.scaled = scene.add.container(0, 0);
    this.root.add(this.scaled);

    const at = (p: Joint) => ({ x: p.x - DESIGN_ANCHOR.x, y: p.y - DESIGN_ANCHOR.y });
    const seg = (spec: SegmentSpec, depth: number) =>
      scene.add
        .image(0, 0, spec.texture)
        .setOrigin(spec.pivotX / spec.width, spec.pivotY / spec.height)
        .setDepth(depth);

    // Static base body (head/torso/vest/legs/quiver — one coherent piece).
    const baseBody = scene.add
      .image(BASE_BODY.offsetX - DESIGN_ANCHOR.x, BASE_BODY.offsetY - DESIGN_ANCHOR.y, BASE_BODY.texture)
      .setOrigin(0, 0)
      .setDepth(0);
    this.scaled.add(baseBody);

    this.drawUpperImg = seg(DRAW_UPPER, 5);
    this.bowUpperImg = seg(BOW_UPPER, 6);
    this.bowForeImg = seg(BOW_FOREARM, 15);
    this.drawForeImg = seg(DRAW_FOREARM, 17);
    this.scaled.add([this.drawUpperImg, this.bowUpperImg, this.bowForeImg, this.drawForeImg]);

    // Bow group at the grip: arrow figure + limb + string (BowController).
    const gripLocal = at(BOW_GRIP);
    this.bowGroup = scene.add.container(gripLocal.x, gripLocal.y).setDepth(20);
    this.bow = new BowController(scene);
    this.bowGroup.add(this.bow.group);
    this.scaled.add(this.bowGroup);

    this.bendBow = pickBend(BOW_SHOULDER, BOW_WRIST, BOW_ELBOW, BONE_LENGTHS.bowUpper, BONE_LENGTHS.bowForearm);
    this.bendDraw = pickBend(DRAW_SHOULDER, DRAW_WRIST, DRAW_ELBOW, BONE_LENGTHS.drawUpper, BONE_LENGTHS.drawForearm);
    this.baseBowUpperAngle = Math.atan2(BOW_ELBOW.y - BOW_SHOULDER.y, BOW_ELBOW.x - BOW_SHOULDER.x);
    this.baseBowForeAngle = Math.atan2(BOW_WRIST.y - BOW_ELBOW.y, BOW_WRIST.x - BOW_ELBOW.x);
    this.baseDrawUpperAngle = Math.atan2(DRAW_ELBOW.y - DRAW_SHOULDER.y, DRAW_ELBOW.x - DRAW_SHOULDER.x);
    this.baseDrawForeAngle = Math.atan2(DRAW_WRIST.y - DRAW_ELBOW.y, DRAW_WRIST.x - DRAW_ELBOW.x);

    this.applyPose(this.pose);
    void at;
  }

  // ------------------------------------------------------------ pose solver
  private placeSegment(
    img: Phaser.GameObjects.Image, joint: Joint, angle: number, baseAngle: number,
  ): void {
    img.setPosition(joint.x - DESIGN_ANCHOR.x, joint.y - DESIGN_ANCHOR.y);
    img.setRotation(angle - baseAngle);
  }

  /**
   * Deterministic pose: pure function of aim delta, draw-wrist target and
   * string release factor. Calling with the READY values reproduces the
   * base illustration exactly.
   */
  applyPose(pose: Pose): void {
    this.pose = { aimDelta: pose.aimDelta, wrist: { ...pose.wrist }, releaseFactor: pose.releaseFactor };
    const { aimDelta, wrist, releaseFactor } = this.pose;

    // Bow arm: wrist/grip rotate around the bow shoulder by the aim delta.
    const bowWrist = rot(BOW_WRIST, BOW_SHOULDER, aimDelta);
    const gripNow = rot(BOW_GRIP, BOW_SHOULDER, aimDelta);
    const bowSol = solveTwoJointIK(BOW_SHOULDER, bowWrist, BONE_LENGTHS.bowUpper, BONE_LENGTHS.bowForearm, this.bendBow);
    const bowUpperAngle = bowSol.upperAngle;
    const bowForeAngle = Math.atan2(bowWrist.y - bowSol.elbow.y, bowWrist.x - bowSol.elbow.x);
    this.placeSegment(this.bowUpperImg, BOW_SHOULDER, bowUpperAngle, this.baseBowUpperAngle);
    this.placeSegment(this.bowForeImg, bowSol.elbow, bowForeAngle, this.baseBowForeAngle);

    // Draw arm: IK to the requested wrist target.
    const drawSol = solveTwoJointIK(DRAW_SHOULDER, wrist, BONE_LENGTHS.drawUpper, BONE_LENGTHS.drawForearm, this.bendDraw);
    const drawUpperAngle = drawSol.upperAngle;
    const drawForeAngle = Math.atan2(wrist.y - drawSol.elbow.y, wrist.x - drawSol.elbow.x);
    this.placeSegment(this.drawUpperImg, DRAW_SHOULDER, drawUpperAngle, this.baseDrawUpperAngle);
    this.placeSegment(this.drawForeImg, drawSol.elbow, drawForeAngle, this.baseDrawForeAngle);

    // Draw hand centre (forearm segment is rigid past the wrist).
    const foreDelta = drawForeAngle - this.baseDrawForeAngle;
    const handOff = rot(
      { x: DRAW_HAND.x - DRAW_WRIST.x, y: DRAW_HAND.y - DRAW_WRIST.y },
      { x: 0, y: 0 },
      foreDelta,
    );
    const handDesign: Joint = { x: wrist.x + handOff.x, y: wrist.y + handOff.y };

    // Bow group at the (rotated) grip.
    this.bowGroup.setPosition(gripNow.x - DESIGN_ANCHOR.x, gripNow.y - DESIGN_ANCHOR.y);
    this.bowGroup.setRotation(aimDelta);

    // Nocked arrow tail tracks the hand along the aim axis.
    const aimDir = { x: Math.cos(aimDelta), y: Math.sin(aimDelta) };
    const tailShift =
      (handDesign.x - DRAW_HAND.x) * aimDir.x + (handDesign.y - DRAW_HAND.y) * aimDir.y;
    this.bow.setArrowShiftPx(tailShift);

    // Bowstring centre: on the hand while drawn, snapping to rest on release.
    const handLocal = rot(handDesign, gripNow, -aimDelta);
    const cx = handLocal.x + (STRING_REST_LOCAL.x - handLocal.x) * releaseFactor;
    const cy = handLocal.y + (STRING_REST_LOCAL.y - handLocal.y) * releaseFactor;
    this.bow.setStringCenter(cx, cy);
  }

  /** Compatibility shim: 0..1 draw amount (READY → pulled) at current aim. */
  setDrawAmount(amount: number): void {
    const w = {
      x: DRAW_WRIST_READY.x + (DRAW_WRIST_PULLED.x - DRAW_WRIST_READY.x) * amount,
      y: DRAW_WRIST_READY.y + (DRAW_WRIST_PULLED.y - DRAW_WRIST_READY.y) * amount,
    };
    this.applyPose({ aimDelta: this.pose.aimDelta, wrist: w, releaseFactor: 0 });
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
    const m = this.bowGroup.getWorldTransformMatrix(
      new Phaser.GameObjects.Components.TransformMatrix(),
    );
    return m.transformPoint(0, 0, out) as Phaser.Math.Vector2;
  }

  getReleasePoint(angle: number, out = new Phaser.Math.Vector2()): Phaser.Math.Vector2 {
    const grip = this.getBowGripWorld(out);
    const ahead = 150 * this.scaleFactor;
    grip.x += Math.cos(angle) * ahead;
    grip.y += Math.sin(angle) * ahead;
    return grip;
  }

  /** Aim delta (rad) that points the bow at a world target (iterated, clamped to the cone). */
  aimDeltaFor(worldX: number, worldY: number): number {
    let delta = this.pose.aimDelta;
    for (let i = 0; i < 2; i++) {
      const gripDesign = rot(BOW_GRIP, BOW_SHOULDER, delta);
      const gripWorld = this.designToWorld(gripDesign);
      delta = clampAimAngle(Math.atan2(worldY - gripWorld.y, worldX - gripWorld.x), AIM_MIN, AIM_MAX);
    }
    return delta;
  }

  /** Back-compat: clamped absolute aim angle toward a world target. */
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
  layout(viewWidth: number, viewHeight: number): void {
    const aspect = viewWidth / Math.max(1, viewHeight);
    const contentW = 1136; // design 114..1250
    let s: number;
    if (aspect < 1.1) {
      s = Math.min((viewHeight * 0.4) / DESIGN_CONTENT.height, (viewWidth - 8) / contentW);
    } else {
      s = Math.min((viewHeight * 0.52) / DESIGN_CONTENT.height, (viewWidth * 0.46) / contentW);
    }
    s = Math.min(0.62, Math.max(0.1, s));
    this.scaleFactor = s;
    this.scaled.setScale(s);
    const x = Math.max(2, viewWidth * 0.012);
    const y = viewHeight - 4;
    this.root.setPosition(x, y);
    this.spawnSafeX = x + (BOW_GRIP.x - DESIGN_ANCHOR.x) * s;
    this.applyPose(this.pose);
  }

  /** Stable pose — no idle drift (spec: torso/lower body remain stable). */
  idleTick(_timeMs: number): void {}

  recoil(scene: Phaser.Scene): void {
    const baseX = this.root.x;
    scene.tweens.add({
      targets: this.root,
      x: baseX - 7 * this.scaleFactor,
      duration: 60,
      yoyo: true,
      ease: "Quad.easeOut",
    });
  }

  /** Current pose snapshot (for tests/debug). */
  poseSnapshot(): { aimDelta: number; wrist: Joint; releaseFactor: number } {
    return { aimDelta: this.pose.aimDelta, wrist: { ...this.pose.wrist }, releaseFactor: this.pose.releaseFactor };
  }

  destroy(): void {
    this.root.destroy(true);
  }
}
