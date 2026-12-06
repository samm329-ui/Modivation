/**
 * Shooting-cone geometry (pure math — unit tested).
 *
 * The bow's release point O is the cone apex. Forward is +x. Every balloon
 * must spawn and travel inside ±40° of forward, in front of Rahul, below the
 * HUD strip, and far enough from O to be fairly hittable.
 */
export const CONE_MIN = (-40 * Math.PI) / 180;
export const CONE_MAX = (40 * Math.PI) / 180;
export const CONE_END_ANGLE = (-38 * Math.PI) / 180;

export interface ConeBounds {
  width: number;
  height: number;
  /** Balloons/HUD exclusion: playable y starts below this (canvas px). */
  hudBottom: number;
}

export function angleInCone(angle: number): boolean {
  return angle >= CONE_MIN && angle <= CONE_MAX;
}

/**
 * Distance from origin along `theta` until the ray exits the playable rect:
 * x ∈ [0, width], y ∈ [hudBottom, height]. Returns Infinity if it never exits
 * (cannot happen for rays pointing rightward within the cone).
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
