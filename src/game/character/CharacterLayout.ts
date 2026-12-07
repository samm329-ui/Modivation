/**
 * Rahul character layout — Approach A (Unified Character + Reconstructed
 * Dynamic Bowstring & Single Authoritative Arrow).
 *
 * Design space = original approved illustration canvas (1313×1198 px,
 * Images/Rahul Gandhi in Archer Pose.png). All coordinates below come from
 * `public/assets/rahul-unified/manifest.json` measured directly on the
 * authoritative artwork.
 */
export const CANVAS_WIDTH = 1313;
export const CANVAS_HEIGHT = 1198;

export const DESIGN_ANCHOR = { x: 113, y: 1197 };
export const DESIGN_CONTENT = { width: 956, height: 1198 };

export interface Joint {
  x: number;
  y: number;
}

/** Kneeling base pivot for subtle cohesive breathing/recoil (bottom of trousers/shoes). */
export const BASE_PIVOT: Joint = { x: 550, y: 1195 };

/** Exact bowstring nock tips measured on the original 1313x1198 bow hooks. */
export const BOW_TIP_TOP: Joint = { x: 814, y: 78 };
export const BOW_TIP_BOTTOM: Joint = { x: 832, y: 880 };

/** Bow grip & arrow rest anchors (design coords). */
export const BOW_GRIP: Joint = { x: 988, y: 444 };
export const BOW_ARROW_REST: Joint = { x: 996, y: 389 };

/** Straight resting bowstring midpoint between BOW_TIP_TOP and BOW_TIP_BOTTOM. */
export const STRING_REST: Joint = {
  x: (BOW_TIP_TOP.x + BOW_TIP_BOTTOM.x) / 2,
  y: (BOW_TIP_TOP.y + BOW_TIP_BOTTOM.y) / 2,
};

/**
 * Pinch point inside the drawing fingers (design coords).
 * Note: during READY the character holds the bow at full draw; during DRAW
 * the string/nock pulls subtly back 4px inside the hand while the unified
 * character braces smoothly backward.
 */
export const DRAW_HAND_READY: Joint = { x: 556, y: 413.9 };
export const DRAW_HAND_PULLED: Joint = { x: 551, y: 414.2 };
export const DRAW_HAND_RELEASED: Joint = { x: 556, y: 413.9 };

/** Native angle of the arrow in the approved illustration (-3.234 deg). */
export const ARROW_NATIVE_ANGLE = (-3.234 * Math.PI) / 180;

/** Authoritative arrow sprite spec (`rahul_arrow.png`, straightened to 0 rad). */
export const ARROW_SPEC = {
  texture: "rahul-arrow",
  pivotX: 7,
  pivotY: 37.5,
  width: 706,
  height: 75,
} as const;

/** Foreground pinching fingers overlay (`rahul_draw_fingers_fg.png`), exact canvas offset. */
export const FINGERS_FG = {
  texture: "rahul-fingers-fg",
  x: 490,
  y: 390,
  width: 74,
  height: 54,
} as const;

/**
 * Permitted aiming envelope, relative to horizontal-right (radians,
 * screen coords): horizontal (0) up to 45° elevation. Matches the frozen
 * ConeGeometry shooting envelope — the unified rig's aim tilt stays subtle
 * at steep elevations, so 45° is the practical hard limit.
 */
export const AIM_MIN = -0.785398;
export const AIM_MAX = 0;
export const AIM_READY = 0;
