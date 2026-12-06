import { describe, it, expect } from "vitest";
import { SeededRandom } from "../src/game/systems/SeededRandom";

describe("SeededRandom", () => {
  it("same seed reproduces the same sequence", () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it("different seeds diverge", () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    expect(Array.from({ length: 5 }, () => a.next())).not.toEqual(
      Array.from({ length: 5 }, () => b.next()),
    );
  });

  it("range/int respect bounds", () => {
    const r = new SeededRandom(7);
    for (let i = 0; i < 500; i++) {
      const v = r.range(5, 9);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThan(9);
      const n = r.int(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it("shuffled is a permutation", () => {
    const r = new SeededRandom(9);
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = r.shuffled(input);
    expect([...out].sort((x, y) => x - y)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // input untouched
  });
});
