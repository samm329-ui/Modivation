import { describe, it, expect } from "vitest";
import {
  solveTwoJointIK,
  clampAimAngle,
  angleDelta,
  segmentPointDistance,
} from "../src/game/systems/ArmIK";

describe("two-joint IK", () => {
  it("elbow sits at correct distance from shoulder and wrist", () => {
    const S = { x: 0, y: 0 };
    const W = { x: 120, y: 40 };
    const sol = solveTwoJointIK(S, W, 100, 90);
    const dSE = Math.hypot(sol.elbow.x - S.x, sol.elbow.y - S.y);
    const dEW = Math.hypot(W.x - sol.elbow.x, W.y - sol.elbow.y);
    expect(dSE).toBeCloseTo(100, 6);
    expect(dEW).toBeCloseTo(90, 6);
    expect(sol.clamped).toBe(false);
  });

  it("clamps unreachable wrist targets onto the reachable arc", () => {
    const S = { x: 0, y: 0 };
    const W = { x: 1000, y: 0 };
    const sol = solveTwoJointIK(S, W, 100, 90);
    expect(sol.clamped).toBe(true);
    expect(sol.reach).toBeCloseTo(190 - 0.0001, 4);
    const dEW = Math.hypot(sol.reach - sol.elbow.x, 0 - sol.elbow.y);
    expect(dEW).toBeCloseTo(90, 4);
  });

  it("straight-ahead target gives straight arm (no bend flip)", () => {
    const sol = solveTwoJointIK({ x: 0, y: 0 }, { x: 190, y: 0 }, 100, 90);
    expect(Math.abs(sol.elbow.y)).toBeLessThan(1);
  });

  it("bend sign is stable (no sudden flips for nearby targets)", () => {
    const a = solveTwoJointIK({ x: 0, y: 0 }, { x: 100, y: 50 }, 100, 90, -1);
    const b = solveTwoJointIK({ x: 0, y: 0 }, { x: 102, y: 52 }, 100, 90, -1);
    expect(Math.sign(a.elbow.y - 25)).toBe(Math.sign(b.elbow.y - 26));
    expect(Math.abs(a.elbow.y - b.elbow.y)).toBeLessThan(20);
  });

  it("Aim angle clamping", () => {
    expect(clampAimAngle(-2, -0.98, 0.52)).toBe(-0.98);
    expect(clampAimAngle(2, -0.98, 0.52)).toBe(0.52);
    expect(clampAimAngle(0.1, -0.98, 0.52)).toBe(0.1);
  });

  it("angleDelta wraps shortest arc", () => {
    expect(angleDelta(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(0.2, 9);
    expect(angleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(0.2, 9);
  });
});

describe("segmentPointDistance (swept collision)", () => {
  it("point on segment -> 0", () => {
    expect(segmentPointDistance(0, 0, 100, 0, 50, 0)).toBe(0);
  });
  it("point beside segment -> perpendicular distance", () => {
    expect(segmentPointDistance(0, 0, 100, 0, 50, 30)).toBeCloseTo(30, 9);
  });
  it("point beyond end clamps to endpoint", () => {
    expect(segmentPointDistance(0, 0, 100, 0, 160, 0)).toBeCloseTo(60, 9);
  });
  it("fast arrow passing through target centre registers hit (no tunnelling)", () => {
    // Arrow moves 60px in a frame, target radius 12 at midpoint of travel.
    const d = segmentPointDistance(100, 100, 160, 100, 130, 104);
    expect(d).toBeLessThanOrEqual(12 + 8);
  });
});
