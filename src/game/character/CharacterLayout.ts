/**
 * Rahul rig layout — RECONSTRUCTED from the single base-pose illustration
 * (see docs/CHARACTER_RIG.md for the full inspection, cutting method and
 * iteration record).
 *
 * Design space = base illustration pixels (1313×1198). Every layer was cut
 * from the one coherent artwork along anatomical seams, so at the reference
 * pose the layers reassemble pixel-perfectly. Segment sprites carry their
 * joint pivot in pixels; Phaser origins are set from these values.
 *
 * Joints (base-pose coordinates):
 *   neck (505,415)
 *   draw shoulder (430,445) → elbow (335,472) → wrist (470,440), hand (508,434)
 *   bow  shoulder (720,460) → elbow (850,485) → wrist (1005,445), grip (1045,432)
 *   bow tips: top (840,55), bottom (845,935)
 */
export const DESIGN_ANCHOR = { x: 114, y: 1192 };
export const DESIGN_CONTENT = { width: 1132, height: 1192 };

export interface Joint {
  x: number;
  y: number;
}

export const NECK: Joint = { x: 505, y: 415 };

export const DRAW_SHOULDER: Joint = { x: 430, y: 445 };
export const DRAW_ELBOW: Joint = { x: 335, y: 472 };
export const DRAW_WRIST: Joint = { x: 470, y: 440 };
export const DRAW_HAND: Joint = { x: 508, y: 434 };

export const BOW_SHOULDER: Joint = { x: 720, y: 460 };
export const BOW_ELBOW: Joint = { x: 850, y: 485 };
export const BOW_WRIST: Joint = { x: 1005, y: 445 };
export const BOW_HAND: Joint = { x: 1042, y: 432 };
export const BOW_GRIP: Joint = { x: 1045, y: 432 };

export const BOW_TIP_TOP: Joint = { x: 802, y: 98 };
export const BOW_TIP_BOTTOM: Joint = { x: 838, y: 968 };

/** Bowstring tips in bow-group-local coords (relative to grip). */
export const TIP_TOP_LOCAL: Joint = { x: BOW_TIP_TOP.x - BOW_GRIP.x, y: BOW_TIP_TOP.y - BOW_GRIP.y };
export const TIP_BOTTOM_LOCAL: Joint = { x: BOW_TIP_BOTTOM.x - BOW_GRIP.x, y: BOW_TIP_BOTTOM.y - BOW_GRIP.y };
/** String centre at rest (straight line between tips, pulled back 24px). */
export const STRING_REST_LOCAL: Joint = {
  x: (TIP_TOP_LOCAL.x + TIP_BOTTOM_LOCAL.x) / 2 - 24,
  y: (TIP_TOP_LOCAL.y + TIP_BOTTOM_LOCAL.y) / 2,
};

export const BONE_LENGTHS = {
  bowUpper: 132.4,
  bowForearm: 160.1,
  drawUpper: 98.8,
  drawForearm: 138.7,
} as const;

export interface SegmentSpec {
  texture: string;
  /** Pivot pixel inside the sprite (the joint the segment rotates around). */
  pivotX: number;
  pivotY: number;
  width: number;
  height: number;
}

export const BASE_BODY: SegmentSpec & { offsetX: number; offsetY: number } = {
  texture: "rahul2-base-body",
  pivotX: 0,
  pivotY: 0,
  width: 1111,
  height: 1088,
  offsetX: 91,
  offsetY: 110,
};

export const BOW_UPPER: SegmentSpec = { texture: "rahul2-bow-upper", pivotX: 62, pivotY: 62, width: 272, height: 143 };
export const BOW_FOREARM: SegmentSpec = { texture: "rahul2-bow-forearm", pivotX: 58, pivotY: 111, width: 353, height: 169 };
export const DRAW_UPPER: SegmentSpec = { texture: "rahul2-draw-upper", pivotX: 314, pivotY: 57, width: 375, height: 165 };
export const DRAW_FOREARM: SegmentSpec = { texture: "rahul2-draw-forearm", pivotX: 57, pivotY: 86, width: 279, height: 144 };
export const BOW_LIMB: SegmentSpec = { texture: "rahul2-bow-limb", pivotX: 267, pivotY: 432, width: 298, height: 933 };
export const ARROW_FIGURE: SegmentSpec = { texture: "rahul2-arrow-figure", pivotX: 599, pivotY: 83, width: 804, height: 124 };

/** Permitted aiming cone, relative to horizontal-right (radians). */
export const AIM_MIN = -0.698;
export const AIM_MAX = 0.698;
export const AIM_READY = 0;

/** Draw-hand wrist targets (design coords) for the animation states. */
export const DRAW_WRIST_READY: Joint = { ...DRAW_WRIST };
export const DRAW_WRIST_PULLED: Joint = { x: DRAW_WRIST.x - 16, y: DRAW_WRIST.y - 3 };
export const DRAW_WRIST_RELEASED: Joint = { x: DRAW_WRIST.x + 18, y: DRAW_WRIST.y + 10 };
