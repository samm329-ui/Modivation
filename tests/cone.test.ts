import { describe, it, expect } from "vitest";
import {
  CONE_MIN,
  CONE_MAX,
  CONE_MAX_ELEVATION,
  SPAWN_LANES,
  angleInCone,
  computeEntryY,
  computeSpawnLanes,
  elevationTo,
  exitDistance,
  isBallisticallyReachable,
  pickSpawnElevation,
  pointAt,
  validateSpawn,
} from "../src/game/systems/ConeGeometry";
import { SeededRandom } from "../src/game/systems/SeededRandom";

const B = { width: 390, height: 844, hudBottom: 175 };
const O = { x: 245, y: 663 };
const DEG = Math.PI / 180;

describe("shooting cone geometry", () => {
  it("envelope is 0–45° elevation (screen angle −45°…0°)", () => {
    expect(CONE_MAX_ELEVATION).toBeCloseTo(45 * DEG, 12);
    expect(CONE_MIN).toBeCloseTo(-45 * DEG, 12);
    expect(CONE_MAX).toBe(0);
    expect(angleInCone(0)).toBe(true);
    expect(angleInCone(CONE_MAX)).toBe(true);
    expect(angleInCone(CONE_MIN)).toBe(true);
    expect(angleInCone(CONE_MAX + 0.01)).toBe(false); // below horizontal
    expect(angleInCone(CONE_MIN - 0.01)).toBe(false); // steeper than 45°
    expect(angleInCone(Math.PI)).toBe(false); // behind
    expect(angleInCone(-Math.PI / 2)).toBe(false); // straight up
    expect(elevationTo(O.x, O.y, O.x + 100, O.y - 100)).toBeCloseTo(45 * DEG, 12);
  });

  it("spawn lanes are 5–15° / 15–30° / 30–40° at 30% / 50% / 20%", () => {
    expect(SPAWN_LANES.map((l) => [l.minDeg, l.maxDeg, l.weight])).toEqual([
      [5, 15, 0.3],
      [15, 30, 0.5],
      [30, 40, 0.2],
    ]);
    const rng = new SeededRandom(12345);
    const counts = [0, 0, 0];
    const N = 3000;
    for (let i = 0; i < N; i++) {
      const elevDeg = pickSpawnElevation(rng) / DEG;
      expect(elevDeg).toBeGreaterThanOrEqual(5);
      expect(elevDeg).toBeLessThanOrEqual(40);
      if (elevDeg < 15) counts[0]++;
      else if (elevDeg < 30) counts[1]++;
      else counts[2]++;
    }
    expect(counts[0] / N).toBeGreaterThan(0.26);
    expect(counts[0] / N).toBeLessThan(0.34);
    expect(counts[1] / N).toBeGreaterThan(0.46);
    expect(counts[1] / N).toBeLessThan(0.54);
    expect(counts[2] / N).toBeGreaterThan(0.16);
    expect(counts[2] / N).toBeLessThan(0.24);
    // Boundary rolls land at the lane edges.
    expect(pickSpawnElevation({ next: () => 0 })).toBeCloseTo(5 * DEG, 12);
    expect(pickSpawnElevation({ next: () => 0.99 })).toBeCloseTo(39.9 * DEG, 9);
  });

  it("ballistic reachability separates in-envelope targets from unreachable ones", () => {
    const diag = Math.hypot(B.width, B.height);
    expect(isBallisticallyReachable(O.x, O.y, 360, 560, diag, 40)).toBe(true);
    // In direction (steep) but parabolic launch cannot pass through it.
    expect(isBallisticallyReachable(200, 600, 240, 80, diag, 40)).toBe(false);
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
    expect(validateSpawn(O.x, O.y, 380, 180, B, 130)).toContain("outside-cone"); // >45° elevation
    expect(validateSpawn(O.x, O.y, 380, 700, B, 130)).toContain("outside-cone"); // below horizontal
    expect(validateSpawn(O.x, O.y, 500, 700, B, 130)).toContain("outside-viewport");
  });

  it("desktop cone gives long travel distances", () => {
    const d = { width: 1280, height: 800, hudBottom: 175 };
    const o = { x: 340, y: 560 };
    expect(exitDistance(o.x, o.y, 0, d)).toBeCloseTo(940, 6);
    const t = exitDistance(o.x, o.y, -0.5, d);
    expect(t).toBeGreaterThan(400);
  });

  it("computeEntryY produces a deterministic, identical right-side entry height across 100 spawns", () => {
    for (const cfg of [
      { playfieldTop: 170, viewHeight: 768, originX: 215, originY: 600, entryX: 432, radius: 22 },
      { playfieldTop: 155, viewHeight: 640, originX: 165, originY: 510, entryX: 342, radius: 17 },
      { playfieldTop: 201, viewHeight: 870, originX: 350, originY: 590, entryX: 1955, radius: 34 },
    ]) {
      const first = computeEntryY(cfg);
      for (let i = 0; i < 100; i++) {
        expect(computeEntryY(cfg)).toBe(first);
      }
      const elevDeg = (elevationTo(cfg.originX, cfg.originY, cfg.entryX, first) * 180) / Math.PI;
      expect(elevDeg).toBeGreaterThanOrEqual(4.5);
      expect(elevDeg).toBeLessThanOrEqual(20);
      expect(first).toBeGreaterThanOrEqual(cfg.playfieldTop + cfg.radius);
      expect(first).toBeLessThan(cfg.viewHeight - cfg.radius);
    }
  });

  it("computeSpawnLanes produces 3 monotonic right-side lanes inside 0–45°", () => {
    const lanes = computeSpawnLanes({
      playfieldTop: 195,
      viewWidth: 390,
      viewHeight: 844,
      originX: 170,
      originY: 655,
      radius: 21,
    });
    expect(lanes.length).toBe(3);
    expect(lanes[0]).toBeLessThan(lanes[1]);
    expect(lanes[1]).toBeLessThan(lanes[2]);
    for (const y of lanes) {
      const elevDeg = (elevationTo(170, 655, 390 - 25, y) * 180) / Math.PI;
      expect(elevDeg).toBeGreaterThanOrEqual(5);
      expect(elevDeg).toBeLessThanOrEqual(42);
      expect(y).toBeGreaterThanOrEqual(195 + 21);
    }
  });
});
