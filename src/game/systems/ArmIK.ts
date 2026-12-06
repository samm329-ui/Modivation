/**
 * Two-joint arm inverse kinematics (pure math — unit tested).
 *
 * Given shoulder position S, target wrist position W, upper-arm length L1 and
 * forearm length L2, returns the elbow position E and the bone angles.
 * Targets beyond reach are clamped onto the reachable arc (no joint flip:
 * the bend side sign is preserved from a reference pose).
 */
export interface Vec2 {
  x: number;
  y: number;
}

export interface ArmSolution {
  elbow: Vec2;
  /** Angle of upper arm (shoulder -> elbow), radians. */
  upperAngle: number;
  /** Angle of forearm (elbow -> wrist), radians. */
  forearmAngle: number;
  /** True if the wrist target had to be clamped into reach. */
  clamped: boolean;
  /** Distance actually used between shoulder and (possibly clamped) wrist. */
  reach: number;
}

export function solveTwoJointIK(
  shoulder: Vec2,
  wrist: Vec2,
  upperLength: number,
  forearmLength: number,
  bendSign: 1 | -1 = -1, // -1 = elbow bends "down/back" for a rightward arm in screen coords
): ArmSolution {
  const dx = wrist.x - shoulder.x;
  const dy = wrist.y - shoulder.y;
  let dist = Math.hypot(dx, dy);
  const maxReach = upperLength + forearmLength - 0.0001;
  const minReach = Math.abs(upperLength - forearmLength) + 0.0001;
  let clamped = false;
  if (dist > maxReach) {
    dist = maxReach;
    clamped = true;
  } else if (dist < minReach) {
    dist = minReach;
    clamped = true;
  }
  if (dist < 1e-6) {
    dist = 1e-4;
  }
  const baseAngle = Math.atan2(dy, dx);
  // Law of cosines: angle between shoulder->wrist line and upper arm.
  const cosA = (upperLength * upperLength + dist * dist - forearmLength * forearmLength) / (2 * upperLength * dist);
  const clampedCos = Math.min(1, Math.max(-1, cosA));
  const angleA = Math.acos(clampedCos);
  const upperAngle = baseAngle + bendSign * angleA;

  const elbow: Vec2 = {
    x: shoulder.x + Math.cos(upperAngle) * upperLength,
    y: shoulder.y + Math.sin(upperAngle) * upperLength,
  };

  // Effective (possibly clamped) wrist lies along the original direction.
  const effWrist: Vec2 = {
    x: shoulder.x + Math.cos(baseAngle) * dist,
    y: shoulder.y + Math.sin(baseAngle) * dist,
  };
  const forearmAngle = Math.atan2(effWrist.y - elbow.y, effWrist.x - elbow.x);

  return { elbow, upperAngle, forearmAngle, clamped, reach: dist };
}

/** Clamp an aim angle (relative to +x axis) into the permitted shooting cone. */
export function clampAimAngle(angle: number, minAngle: number, maxAngle: number): number {
  return Math.min(maxAngle, Math.max(minAngle, angle));
}

/** Distance from point P to segment AB (swept collision — no tunnelling). */
export function segmentPointDistance(
  ax: number, ay: number, bx: number, by: number, px: number, py: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const len2 = vx * vx + vy * vy;
  const t = len2 > 0 ? Math.min(1, Math.max(0, (wx * vx + wy * vy) / len2)) : 0;
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  return Math.hypot(px - cx, py - cy);
}

/** Shortest-arc angular difference a-b in (-π, π]. */
export function angleDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
