import Phaser from "phaser";
import {
  ARROW_FIGURE,
  BOW_LIMB,
  STRING_REST_LOCAL,
  TIP_BOTTOM_LOCAL,
  TIP_TOP_LOCAL,
  type SegmentSpec,
} from "./CharacterLayout";

function pivotOrigin(spec: SegmentSpec): { x: number; y: number } {
  return { x: spec.pivotX / spec.width, y: spec.pivotY / spec.height };
}

/**
 * Bow limb + nocked arrow figure + flexing bowstring, parented to the aim
 * (bow) group whose origin is the grip. All coordinates are bow-group-local
 * design units (the rig's scaled container applies the uniform scale).
 *
 * - Bow limb: cut from the base illustration, pivot at the grip.
 * - Arrow figure: the base illustration's own arrow (fletching at the draw
 *   hand, shaft through the grip), pivot at the grip; shifts along the aim
 *   axis with the draw hand so its tail stays on the string.
 * - Bowstring: procedural Graphics from tip to tip via the draw point
 *   (hand-derived while drawn, snapping to the rest centre on release).
 */
export class BowController {
  readonly group: Phaser.GameObjects.Container;
  private stringGfx: Phaser.GameObjects.Graphics;
  private arrowFigure: Phaser.GameObjects.Image;
  /** Local point where the string is currently pulled to (design units). */
  stringCenter = { x: STRING_REST_LOCAL.x, y: STRING_REST_LOCAL.y };

  constructor(scene: Phaser.Scene) {
    this.group = scene.add.container(0, 0);

    const limbOrigin = pivotOrigin(BOW_LIMB);
    const limb = scene.add
      .image(0, 0, BOW_LIMB.texture)
      .setOrigin(limbOrigin.x, limbOrigin.y)
      .setDepth(20);

    const arrowOrigin = pivotOrigin(ARROW_FIGURE);
    this.arrowFigure = scene.add
      .image(0, 0, ARROW_FIGURE.texture)
      .setOrigin(arrowOrigin.x, arrowOrigin.y)
      .setDepth(18);

    this.stringGfx = scene.add.graphics().setDepth(25);

    this.group.add([this.arrowFigure, limb, this.stringGfx]);
    this.redraw();
  }

  /** Slide the nocked arrow along the aim axis so its tail tracks the hand. */
  setArrowShiftPx(shift: number): void {
    this.arrowFigure.setX(shift);
  }

  setNockedVisible(visible: boolean): void {
    this.arrowFigure.setVisible(visible);
  }

  setStringCenter(x: number, y: number): void {
    this.stringCenter = { x, y };
    this.redraw();
  }

  redraw(): void {
    const g = this.stringGfx;
    const c = this.stringCenter;
    g.clear();
    g.lineStyle(5, 0x3a2410, 0.95);
    g.beginPath();
    g.moveTo(TIP_TOP_LOCAL.x, TIP_TOP_LOCAL.y);
    g.lineTo(c.x, c.y);
    g.lineTo(TIP_BOTTOM_LOCAL.x, TIP_BOTTOM_LOCAL.y);
    g.strokePath();
  }

  destroy(): void {
    this.group.destroy(true);
  }
}
