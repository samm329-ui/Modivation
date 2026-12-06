import { describe, it, expect } from "vitest";
import {
  CONE_MIN,
  CONE_MAX,
  angleInCone,
  exitDistance,
  pointAt,
  validateSpawn,
} from "../src/game/systems/ConeGeometry";

const B = { width: 390, height: 844, hudBottom: 175 };
const O = { x: 245, y: 663 };

describe("shooting cone geometry", () => {
  it("cone is ±40°", () => {
    expect(angleInCone(0)).toBe(true);
    expect(angleInCone(CONE_MAX)).toBe(true);
    expect(angleInCone(CONE_MIN)).toBe(true);
    expect(angleInCone(CONE_MAX + 0.01)).toBe(false);
    expect(angleInCone(CONE_MIN - 0.01)).toBe(false);
    expect(angleInCone(Math.PI)).toBe(false); // behind
    expect(angleInCone(-Math.PI / 2)).toBe(false); // straight up
  });

  it("exit distance straight ahead reaches right edge", () => {
    expect(exitDistance(O.x, O.y, 0, B)).toBeCloseTo(390 - O.x, 6);
  });

  it("exit distance upward hits HUD bottom boundary", () => {
    const theta = (-40 * Math.PI) / 180;
    const t = exitDistance(O.x, O.y, theta, B);
    const p = pointAt(O.x, O.y, theta, t);
    // Either at right edge or at hudBottom, never beyond viewport.
    expect(p.x).toBeLessThanOrEqual(B.width + 1);
    expect(p.y).toBeGreaterThanOrEqual(B.hudBottom - 1);
  });

  it("spawn validation passes a fair target", () => {
    const p = pointAt(O.x, O.y, -0.3, 130);
    expect(p.y).toBeGreaterThanOrEqual(B.hudBottom);
    expect(validateSpawn(O.x, O.y, p.x, p.y, B, 130)).toEqual([]);
  });

  it("spawn validation flags each rule", () => {
    expect(validateSpawn(O.x, O.y, 100, 663, B, 130)).toContain("behind-origin");
    expect(validateSpawn(O.x, O.y, 260, 660, B, 130)).toContain("too-close");
    expect(validateSpawn(O.x, O.y, 380, 120, B, 130)).toContain("under-hud");
    expect(validateSpawn(O.x, O.y, 380, 180, B, 130)).toContain("outside-cone");
    expect(validateSpawn(O.x, O.y, 500, 700, B, 130)).toContain("outside-viewport");
  });

  it("desktop cone gives long travel distances", () => {
    const d = { width: 1280, height: 800, hudBottom: 175 };
    const o = { x: 340, y: 560 };
    expect(exitDistance(o.x, o.y, 0, d)).toBeCloseTo(940, 6);
    const t = exitDistance(o.x, o.y, -0.5, d);
    expect(t).toBeGreaterThan(400);
  });
});
