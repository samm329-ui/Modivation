import {
  ballisticPoint,
  computeBallisticVelocity,
} from "./Ballistic";

/**
 * Shooting envelope (pure math — unit tested).
 *
 * Frozen gameplay constraint: the targetable region is the forward-facing
 * area above the bow's horizontal, elevation **0°–45°** (screen angle
 * −45°…0°, y-down). The bow release point O is the apex; forward is +x and
 * up is elevation-positive. Balloons spawn by elevation lane —
 * Low 5–15° (30%), Middle 15–30° (50%), High 30–40° (20%) — keeping a 5°
 * safety margin below the hard 45° limit. No balloon may spawn or travel
 * (while targetable) outside 0–45°, behind the bow, or directly over the
 * character. Difficulty rises via speed / spawn rate / simultaneous targets,
 * never via steeper angles.
 */
const deg = (d: number) => (d * Math.PI) / 180;

export const CONE_MIN = deg(-45); // steepest permitted aim (screen angle)
export const CONE_MAX = 0; // horizontal forward
export const CONE_MAX_ELEVATION = deg(45);
export const CONE_END_ANGLE = deg(-40); // top of the High spawn lane

export interface SpawnLane {
  /** Elevation range in degrees above horizontal. */
  minDeg: number;
  maxDeg: number;
  /** Share of spawns (Low 30% / Middle 50% / High 20%). */
  weight: number;
}

export const SPAWN_LANES: readonly SpawnLane[] = [
  { minDeg: 5, maxDeg: 15, weight: 0.3 },
  { minDeg: 15, maxDeg: 30, weight: 0.5 },
  { minDeg: 30, maxDeg: 40, weight: 0.2 },
];

/** Pick a spawn elevation (radians, up-positive) by lane probability. */
export function pickSpawnElevation(rng: { next(): number }): number {
  const roll = rng.next();
  let acc = 0;
  for (const lane of SPAWN_LANES) {
    acc += lane.weight;
    if (roll <= acc) {
      return deg(lane.minDeg + rng.next() * (lane.maxDeg - lane.minDeg));
    }
  }
  const last = SPAWN_LANES[SPAWN_LANES.length - 1];
  return deg(last.minDeg + rng.next() * (last.maxDeg - last.minDeg));
}

/** Elevation above horizontal (radians, up-positive) for a screen angle. */
export function elevationOfAngle(screenAngle: number): number {
  return -screenAngle;
}

/** Elevation (radians, up-positive) of point (x,y) seen from origin O. */
export function elevationTo(ox: number, oy: number, x: number, y: number): number {
  return Math.atan2(oy - y, x - ox);
}

export function angleInCone(angle: number): boolean {
  return angle >= CONE_MIN && angle <= CONE_MAX;
}

export interface ConeBounds {
  width: number;
  height: number;
  /** Balloons/HUD exclusion: playable y starts below this (canvas px). */
  hudBottom: number;
}

/**
 * Distance from origin along `theta` until the ray exits the playable rect:
 * x ∈ [0, width], y ∈ [hudBottom, height]. Returns Infinity if it never exits.
 */
export function exitDistance(ox: number, oy: number, theta: number, b: ConeBounds): number {
  const dx = Math.cos(theta);
  const dy = Math.sin(theta);
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (b.width - ox) / dx);
  else if (dx < -1e-9) t = Math.min(t, (0 - ox) / dx);
  if (dy > 1e-9) t = Math.min(t, (b.height - oy) / dy);
  else if (dy < -1e-9) t = Math.min(t, (b.hudBottom - oy) / dy);
  return t;
}

export function pointAt(ox: number, oy: number, theta: number, dist: number): { x: number; y: number } {
  return { x: ox + Math.cos(theta) * dist, y: oy + Math.sin(theta) * dist };
}

/**
 * Validate a spawn point against every fairness rule. Returns the list of
 * violated rules (empty = valid). Used at spawn time and by debug metrics.
 * Angles are measured from the actual bow release origin.
 */
export function validateSpawn(
  ox: number, oy: number, x: number, y: number, b: ConeBounds, minDistance: number,
): string[] {
  const problems: string[] = [];
  const dx = x - ox;
  const dy = y - oy;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  if (!angleInCone(angle)) problems.push("outside-cone");
  if (x <= ox) problems.push("behind-origin");
  if (dist < minDistance) problems.push("too-close");
  if (y < b.hudBottom) problems.push("under-hud");
  if (x < 0 || x > b.width || y < 0 || y > b.height) problems.push("outside-viewport");
  return problems;
}

/**
 * Trajectory reachability against the real arrow physics: solve the launch
 * velocity for this target (with the solver's speed/angle clamps applied)
 * and check the trajectory actually passes within `tolerance` px of it.
 * The direction-to-target envelope and parabolic reachability are separate
 * constraints — both must hold.
 */
export function isBallisticallyReachable(
  ox: number, oy: number, tx: number, ty: number, viewDiagonal: number, tolerance: number,
): boolean {
  const origin = { x: ox, y: oy };
  const v = computeBallisticVelocity(origin, { x: tx, y: ty }, viewDiagonal);
  const p = ballisticPoint(origin, v, v.flightTime);
  return Math.hypot(p.x - tx, p.y - ty) <= tolerance;
}

/**
 * Authoritative fixed right-side vertical entry coordinate for a layout.
 * Starts at `playfieldTop + 0.56 * playfieldHeight` and calibrates against
 * the bow release origin so every balloon enters inside [5°, 22°] elevation
 * and keeps a generous horizontal corridor before hitting the 45° ceiling.
 */
export function computeEntryY(opts: {
  playfieldTop: number;
  viewHeight: number;
  originX: number;
  originY: number;
  entryX: number;
  radius: number;
}): number {
  const { playfieldTop, viewHeight, originX, originY, entryX, radius } = opts;
  const playfieldHeight = Math.max(120, viewHeight - playfieldTop);
  const desiredY = playfieldTop + 0.56 * playfieldHeight;
  const dxEntry = Math.max(80, entryX - originX);

  // Elevation bounds at the right entry point:
  // min 5° above horizontal (clear of 0° bottom edge); max 15° so horizontal
  // flight keeps a wide corridor before approaching the 45° limit.
  const maxYForMinElev = originY - Math.max(28, Math.tan(deg(5)) * dxEntry);
  const minYForMaxElev = originY - Math.min(playfieldHeight * 0.42, Math.tan(deg(15)) * dxEntry);

  const loElev = Math.min(minYForMaxElev, maxYForMinElev);
  const hiElev = Math.max(minYForMaxElev, maxYForMinElev);
  const calibrated = Math.min(hiElev, Math.max(loElev, desiredY));

  const minPlayY = playfieldTop + radius + 8;
  const maxPlayY = Math.max(minPlayY, viewHeight - radius * 1.6);
  return Math.min(maxPlayY, Math.max(minPlayY, calibrated));
}

/**
 * Three predetermined right-side horizontal spawn lanes (Upper / Middle / Lower)
 * inside the 0°–45° shooting envelope measured from the bow release origin.
 * Spreads targets across upper-right, central-right, and lower-right space
 * without crowding onto a single horizontal line.
 */
export function computeSpawnLanes(opts: {
  playfieldTop: number;
  viewWidth: number;
  viewHeight: number;
  originX: number;
  originY: number;
  radius: number;
}): number[] {
  const { playfieldTop, viewWidth, viewHeight, originX, originY, radius } = opts;
  const playableRightX = viewWidth - radius - 4;
  const dxPlay = Math.max(80, playableRightX - originX);

  const minPlayY = playfieldTop + radius + 14;
  const maxPlayY = Math.max(minPlayY, viewHeight - radius * 1.7);

  // Upper lane ~30° at right edge, lower lane ~8° at right edge (strictly inside 0..45°).
  const yUpperRaw = originY - Math.tan(deg(30)) * dxPlay;
  const yLowerRaw = originY - Math.max(26, Math.tan(deg(8)) * dxPlay);

  const yUpper = Math.min(maxPlayY, Math.max(minPlayY, yUpperRaw));
  const yLower = Math.min(maxPlayY, Math.max(yUpper + 8, yLowerRaw));
  const yMid = (yUpper + yLower) * 0.5;
  return [yUpper, yMid, yLower];
}
