import Phaser from "phaser";
import {
  ARROW_NATIVE_ANGLE,
  ARROW_SPEC,
  BOW_TIP_BOTTOM,
  BOW_TIP_TOP,
  DESIGN_ANCHOR,
  DRAW_HAND_READY,
  STRING_REST,
  type Joint,
} from "./CharacterLayout";

const toLocal = (p: Joint): Joint => ({
  x: p.x - DESIGN_ANCHOR.x,
  y: p.y - DESIGN_ANCHOR.y,
});

const TIP_TOP = toLocal(BOW_TIP_TOP);
const TIP_BOTTOM = toLocal(BOW_TIP_BOTTOM);
const REST_POS = toLocal(STRING_REST);
const READY_PINCH = toLocal(DRAW_HAND_READY);

/**
 * Weapon overlay for Approach A (Unified Character):
 * - Renders the single authoritative dynamic bowstring (`Phaser.GameObjects.Graphics`)
 *   connecting the exact bow nock tips through the drawing-hand vertex.
 * - Renders the single nocked arrow (`rahul-arrow`), hidden on release so only
 *   one arrow exists across READY -> DRAW -> RELEASE -> FLIGHT -> RECOVER.
 *
 * All coordinates are relative to `DESIGN_ANCHOR` inside `RahulRig.scaled`.
 */
export class BowController {
  readonly group: Phaser.GameObjects.Container;
  private stringGfx: Phaser.GameObjects.Graphics;
  private arrowImg: Phaser.GameObjects.Image;
  stringCenter: Joint = { x: READY_PINCH.x, y: READY_PINCH.y };

  constructor(scene: Phaser.Scene) {
    this.group = scene.add.container(0, 0);

    this.stringGfx = scene.add.graphics();
    this.arrowImg = scene.add
      .image(READY_PINCH.x, READY_PINCH.y, ARROW_SPEC.texture)
      .setOrigin(ARROW_SPEC.pivotX / ARROW_SPEC.width, ARROW_SPEC.pivotY / ARROW_SPEC.height)
      .setRotation(ARROW_NATIVE_ANGLE);

    this.group.add([this.stringGfx, this.arrowImg]);
    this.redraw();
  }

  /** Position the nocked arrow's tail (nock) and rotation in rig-scaled coords. */
  setArrowPose(designPinch: Joint, angleRad: number): void {
    this.arrowImg.setPosition(
      designPinch.x - DESIGN_ANCHOR.x,
      designPinch.y - DESIGN_ANCHOR.y,
    );
    this.arrowImg.setRotation(angleRad);
  }

  setNockedVisible(visible: boolean): void {
    this.arrowImg.setVisible(visible);
  }

  /** Set the string vertex in design coordinates, blended toward rest on release. */
  setStringVertex(designVertex: Joint, releaseFactor: number): void {
    const vx = designVertex.x - DESIGN_ANCHOR.x;
    const vy = designVertex.y - DESIGN_ANCHOR.y;
    this.stringCenter = {
      x: vx + (REST_POS.x - vx) * releaseFactor,
      y: vy + (REST_POS.y - vy) * releaseFactor,
    };
    this.redraw();
  }

  redraw(): void {
    const g = this.stringGfx;
    const c = this.stringCenter;
    g.clear();
    g.lineStyle(5, 0x2d1608, 0.98);
    g.beginPath();
    g.moveTo(TIP_TOP.x, TIP_TOP.y);
    g.lineTo(c.x, c.y);
    g.lineTo(TIP_BOTTOM.x, TIP_BOTTOM.y);
    g.strokePath();
  }

  destroy(): void {
    this.group.destroy(true);
  }
}
