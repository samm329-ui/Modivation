import { describe, it, expect } from "vitest";
import {
  ScoreManager,
  accuracyOf,
  performanceRating,
  freshStats,
  type SessionStats,
} from "../src/game/systems/ScoreManager";

describe("scoring & combos", () => {
  it("first hit awards 10", () => {
    const sm = new ScoreManager();
    sm.registerShotFired();
    expect(sm.registerHit(0)).toBe(10);
    expect(sm.stats.score).toBe(10);
    expect(sm.stats.streak).toBe(1);
    expect(sm.currentMultiplier()).toBe(1);
  });

  it("difficulty multiplier scales the award but not the combo", () => {
    const sm = new ScoreManager();
    expect(sm.registerHit(0, false, 3)).toBe(30);
    expect(sm.registerHit(100, false, 3)).toBe(30);
    expect(sm.registerHit(200, false, 3)).toBe(60); // 3-hit combo ×2, on Hard ×3
    expect(sm.stats.score).toBe(120);
    expect(sm.stats.streak).toBe(3);
    expect(sm.stats.highestCombo).toBe(2);
  });

  it("3rd consecutive hit is ×2 (20), 6th is ×3 (30), 10th is ×5 (50)", () => {
    const sm = new ScoreManager();
    const awards: number[] = [];
    for (let i = 0; i < 10; i++) {
      sm.registerShotFired();
      awards.push(sm.registerHit(i * 400));
    }
    expect(awards).toEqual([10, 10, 20, 20, 20, 30, 30, 30, 30, 50]);
    expect(sm.stats.score).toBe(250);
    expect(sm.stats.highestCombo).toBe(5);
    expect(sm.currentMultiplier()).toBe(5);
  });

  it("miss resets combo, deducts nothing", () => {
    const sm = new ScoreManager();
    sm.registerHit(0);
    sm.registerHit(100);
    sm.registerHit(200);
    const scoreBefore = sm.stats.score;
    sm.registerMiss();
    expect(sm.stats.streak).toBe(0);
    expect(sm.stats.score).toBe(scoreBefore);
    expect(sm.stats.misses).toBe(1);
    expect(sm.currentMultiplier()).toBe(1);
  });

  it("escape is recorded separately and does NOT reset the streak", () => {
    const sm = new ScoreManager();
    sm.registerHit(0);
    sm.registerHit(100);
    sm.registerHit(200);
    sm.registerEscape();
    expect(sm.stats.streak).toBe(3);
    expect(sm.currentMultiplier()).toBe(2);
    expect(sm.stats.escaped).toBe(1);
    expect(sm.stats.misses).toBe(0);
  });

  it("combo expires after 2.5s without a hit", () => {
    const sm = new ScoreManager();
    sm.registerHit(1000);
    sm.registerHit(1100);
    expect(sm.expireComboIfStale(3599)).toBe(false);
    expect(sm.stats.streak).toBe(2);
    expect(sm.expireComboIfStale(3601)).toBe(true);
    expect(sm.stats.streak).toBe(0);
  });

  it("counts promises vs controversies separately", () => {
    const sm = new ScoreManager();
    sm.registerHit(0, false);
    sm.registerHit(10, true);
    expect(sm.stats.promisesRevealed).toBe(1);
    expect(sm.stats.controversiesRevealed).toBe(1);
  });

  it("reset clears everything", () => {
    const sm = new ScoreManager();
    sm.registerHit(0);
    sm.registerMiss();
    sm.reset();
    expect(sm.stats).toEqual(freshStats());
  });
});

describe("accuracy", () => {
  const cases: Array<[number, number, number]> = [
    [0, 0, 0],
    [1, 1, 100],
    [2, 1, 50],
    [10, 8, 80],
    [20, 15, 75],
    [100, 87, 87],
  ];
  it.each(cases)("shots=%i hits=%i -> %i%%", (shots, hits, expected) => {
    const s: SessionStats = { ...freshStats(), shotsFired: shots, hits };
    expect(accuracyOf(s)).toBe(expected);
  });

  it("never divides by zero / NaN", () => {
    expect(Number.isNaN(accuracyOf(freshStats()))).toBe(false);
  });
});

describe("performance rating", () => {
  const mk = (shots: number, hits: number): SessionStats => ({
    ...freshStats(),
    shotsFired: shots,
    hits,
  });
  it("1-shot 100% is NOT master (minimum volume)", () => {
    expect(performanceRating(mk(1, 1))).not.toBe("MASTER SHARPSHOOTER");
  });
  it("90%+ with volume is master", () => {
    expect(performanceRating(mk(20, 18))).toBe("MASTER SHARPSHOOTER");
  });
  it("75%+ with volume is expert", () => {
    expect(performanceRating(mk(12, 9))).toBe("EXPERT ARCHER");
  });
  it("low accuracy is beginner", () => {
    expect(performanceRating(mk(10, 2))).toBe("BEGINNER");
  });
});
