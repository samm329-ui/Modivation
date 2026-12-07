/**
 * Ballistic launch solver (pure math — unit tested, no Phaser).
 *
 * Screen coordinates: +x right, +y DOWN. Gravity positive-downward.
 * For a chosen flight time T the velocity that passes through the target:
 *   vx = (tx-x0)/T
 *   vy = (ty-y0-½gT²)/T
 * Velocity magnitude and launch angle are clamped to gameplay limits.
 */
export const GRAVITY = 1050; // px/s²
export const MAX_LAUNCH_SPEED = 1750;
export const MAX_LAUNCH_ANGLE = 0.95; // rad from horizontal

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function computeBallisticVelocity(
  origin: { x: number; y: number },
  target: { x: number; y: number },
  viewDiagonal: number,
  gravity = GRAVITY,
): { vx: number; vy: number; flightTime: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  const isMobileDiag = viewDiagonal < 1100;
  const cruiseSpeed = isMobileDiag
    ? clamp(viewDiagonal * 0.54, 440, 560)
    : clamp(viewDiagonal * 0.85, 850, 1450);
  const T = isMobileDiag
    ? clamp(dist / cruiseSpeed, 0.36, 0.54)
    : clamp(dist / cruiseSpeed, 0.36, 1.25);
  let vx = dx / T;
  let vy = (dy - 0.5 * gravity * T * T) / T;
  const mag = Math.hypot(vx, vy);
  if (mag > MAX_LAUNCH_SPEED) {
    vx *= MAX_LAUNCH_SPEED / mag;
    vy *= MAX_LAUNCH_SPEED / mag;
  }
  const angle = Math.atan2(vy, vx);
  const clampedAngle = clamp(angle, -MAX_LAUNCH_ANGLE, MAX_LAUNCH_ANGLE);
  if (clampedAngle !== angle) {
    const m = Math.hypot(vx, vy);
    vx = Math.cos(clampedAngle) * m;
    vy = Math.sin(clampedAngle) * m;
  }
  return { vx, vy, flightTime: T };
}

/** Position on the trajectory at time t (for tests/interpolation checks). */
export function ballisticPoint(
  origin: { x: number; y: number },
  v: { vx: number; vy: number },
  t: number,
  gravity = GRAVITY,
): { x: number; y: number } {
  return {
    x: origin.x + v.vx * t,
    y: origin.y + v.vy * t + 0.5 * gravity * t * t,
  };
}
