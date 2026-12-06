import { describe, it, expect } from "vitest";
import {
  computeBallisticVelocity,
  ballisticPoint,
  GRAVITY,
  MAX_LAUNCH_SPEED,
} from "../src/game/systems/Ballistic";
import { segmentPointDistance } from "../src/game/systems/ArmIK";

describe("ballistic launch solver", () => {
  it("trajectory passes through the aiming point at flight time T", () => {
    const origin = { x: 300, y: 520 };
    const target = { x: 900, y: 300 };
    const v = computeBallisticVelocity(origin, target, Math.hypot(1280, 800));
    const p = ballisticPoint(origin, v, v.flightTime);
    expect(p.x).toBeCloseTo(target.x, 6);
    expect(p.y).toBeCloseTo(target.y, 6);
  });

  it("trajectory is visibly parabolic (mid-flight drops below the straight line)", () => {
    const origin = { x: 200, y: 500 };
    const target = { x: 1000, y: 500 };
    const v = computeBallisticVelocity(origin, target, Math.hypot(1280, 800));
    const mid = ballisticPoint(origin, v, v.flightTime / 2);
    // Straight-line midpoint would be y=500; gravity compensation arcs above it.
    expect(mid.y).toBeLessThan(500 - 5);
    expect(mid.x).toBeCloseTo(600, 0);
  });

  it("velocity magnitude is bounded", () => {
    const v = computeBallisticVelocity({ x: 0, y: 0 }, { x: 1300, y: -700 }, Math.hypot(1920, 1080));
    expect(Math.hypot(v.vx, v.vy)).toBeLessThanOrEqual(MAX_LAUNCH_SPEED + 1e-6);
  });

  it("launch angle is clamped to the permitted cone", () => {
    // Target almost straight up: raw vy would be hugely negative.
    const v = computeBallisticVelocity({ x: 300, y: 600 }, { x: 330, y: 60 }, Math.hypot(1280, 800));
    const angle = Math.atan2(v.vy, v.vx);
    expect(Math.abs(angle)).toBeLessThanOrEqual(0.95 + 1e-9);
  });

  it("gravity constant is the tuned gameplay value", () => {
    expect(GRAVITY).toBe(1300);
  });

  it("swept segment catches a fast arrow crossing a small balloon", () => {
    // Arrow moves 80px per physics substep window through a 24px-radius target.
    const d = segmentPointDistance(100, 300, 180, 290, 140, 296);
    expect(d).toBeLessThanOrEqual(24 + 10);
  });

  it("near-miss segment does not register", () => {
    const d = segmentPointDistance(100, 300, 180, 290, 140, 340);
    expect(d).toBeGreaterThan(24 + 10);
  });
});
