import { describe, it, expect } from "vitest";
import { DifficultyManager } from "../src/game/systems/DifficultyManager";

const D = 60;

describe("difficulty progression", () => {
  it("normal: spawn interval interpolates 1200 -> 650 over 60s", () => {
    const dm = new DifficultyManager("normal");
    expect(dm.spawnIntervalAt(0, D)).toBe(1200);
    expect(dm.spawnIntervalAt(60, D)).toBe(650);
    const mid = dm.spawnIntervalAt(30, D);
    expect(mid).toBeGreaterThan(650);
    expect(mid).toBeLessThan(1200);
    // eased (p^2): at 30s progress .25 -> 1200 - 550*.25 = 1062.5
    expect(mid).toBeCloseTo(1062.5, 5);
  });

  it("easy and hard end-points match the spec table", () => {
    const easy = new DifficultyManager("easy");
    expect(easy.spawnIntervalAt(0, D)).toBe(1500);
    expect(easy.spawnIntervalAt(60, D)).toBe(1000);
    expect(easy.balloonSpeedAt(0, D)).toBe(90);
    expect(easy.balloonSpeedAt(60, D)).toBe(170);
    const hard = new DifficultyManager("hard");
    expect(hard.spawnIntervalAt(0, D)).toBe(900);
    expect(hard.spawnIntervalAt(60, D)).toBe(400);
    expect(hard.balloonSpeedAt(0, D)).toBe(160);
    expect(hard.balloonSpeedAt(60, D)).toBe(320);
  });

  it("interval decreases and speed increases monotonically", () => {
    for (const d of ["easy", "normal", "hard"] as const) {
      const dm = new DifficultyManager(d);
      let prevInterval = Infinity;
      let prevSpeed = -Infinity;
      for (let t = 0; t <= 60; t += 5) {
        const interval = dm.spawnIntervalAt(t, D);
        const speed = dm.balloonSpeedAt(t, D);
        expect(interval).toBeLessThanOrEqual(prevInterval);
        expect(speed).toBeGreaterThanOrEqual(prevSpeed);
        prevInterval = interval;
        prevSpeed = speed;
      }
      expect(prevInterval).toBe(dm.config.minSpawnIntervalMs);
    }
  });

  it("clamps progress outside [0, duration]", () => {
    const dm = new DifficultyManager("normal");
    expect(dm.spawnIntervalAt(-10, D)).toBe(1200);
    expect(dm.spawnIntervalAt(600, D)).toBe(650);
  });

  it("stage boundaries", () => {
    const dm = new DifficultyManager("normal");
    expect(dm.stageAt(0)).toBe("Opening");
    expect(dm.stageAt(9.9)).toBe("Opening");
    expect(dm.stageAt(10)).toBe("Build-up");
    expect(dm.stageAt(19.9)).toBe("Build-up");
    expect(dm.stageAt(20)).toBe("Acceleration");
    expect(dm.stageAt(34.9)).toBe("Acceleration");
    expect(dm.stageAt(35)).toBe("Pressure");
    expect(dm.stageAt(49.9)).toBe("Pressure");
    expect(dm.stageAt(50)).toBe("Final rush");
    expect(dm.stageAt(60)).toBe("Final rush");
  });

  it("group spawns only after 35s and below the cap", () => {
    const dm = new DifficultyManager("normal"); // max 7, chance .12
    expect(dm.wantsGroupSpawn(20, 2, 0)).toBe(false); // too early
    expect(dm.wantsGroupSpawn(40, 6, 0)).toBe(false); // at cap-1
    expect(dm.wantsGroupSpawn(40, 2, 0.5)).toBe(false); // roll above chance
    expect(dm.wantsGroupSpawn(40, 2, 0.05)).toBe(true);
    const easy = new DifficultyManager("easy");
    expect(easy.wantsGroupSpawn(50, 1, 0)).toBe(false); // easy never groups
  });
});
