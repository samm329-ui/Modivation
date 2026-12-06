import { describe, it, expect } from "vitest";
import { GameStorage } from "../src/game/systems/Storage";

class FakeStore {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const run = (score: number) => ({
  difficulty: "normal" as const,
  score,
  accuracy: 80,
  highestCombo: 3,
  hits: 10,
  misses: 2,
  escaped: 1,
});

describe("GameStorage", () => {
  it("defaults when empty", () => {
    const s = new GameStorage(new FakeStore());
    expect(s.get().bestScore).toBe(0);
    expect(s.get().soundEnabled).toBe(true);
    expect(s.get().preferredDifficulty).toBe("normal");
  });

  it("records runs and tracks best", () => {
    const store = new FakeStore();
    const s = new GameStorage(store);
    expect(s.recordRun(run(100)).isNewBest).toBe(true);
    expect(s.recordRun(run(50)).isNewBest).toBe(false);
    expect(s.get().bestScore).toBe(100);
    expect(s.get().gamesPlayed).toBe(2);
    expect(s.get().totalHits).toBe(20);
    // Reload from same store
    const s2 = new GameStorage(store);
    expect(s2.get().bestScore).toBe(100);
    expect(s2.get().gamesPlayed).toBe(2);
  });

  it("survives corrupted stored data", () => {
    const store = new FakeStore();
    store.data.set("modiPromisePop.bestScore", "not-a-number");
    store.data.set("modiPromisePop.bestScoreByDifficulty", "{broken json");
    store.data.set("modiPromisePop.preferredDifficulty", "ludicrous");
    const s = new GameStorage(store);
    expect(s.get().bestScore).toBe(0);
    expect(s.get().bestScoreByDifficulty).toEqual({});
    expect(s.get().preferredDifficulty).toBe("normal");
  });

  it("works with storage unavailable (null store)", () => {
    const s = new GameStorage(null);
    s.setSoundEnabled(false);
    expect(s.get().soundEnabled).toBe(false);
    expect(s.recordRun(run(10)).isNewBest).toBe(true);
  });

  it("persists sound + difficulty preferences", () => {
    const store = new FakeStore();
    const s = new GameStorage(store);
    s.setSoundEnabled(false);
    s.setPreferredDifficulty("hard");
    const s2 = new GameStorage(store);
    expect(s2.get().soundEnabled).toBe(false);
    expect(s2.get().preferredDifficulty).toBe("hard");
  });
});
