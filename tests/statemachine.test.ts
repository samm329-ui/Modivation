import { describe, it, expect, vi } from "vitest";
import { GameStateMachine, gameplayLive } from "../src/game/systems/GameStateMachine";

describe("game state machine", () => {
  it("full legal journey HOME -> COUNTDOWN -> PLAYING -> PAUSED -> PLAYING -> REVEAL -> PLAYING -> GAME_OVER -> COUNTDOWN", () => {
    const sm = new GameStateMachine();
    expect(sm.state).toBe("HOME");
    expect(sm.transition("COUNTDOWN")).toBe(true);
    expect(sm.transition("PLAYING")).toBe(true);
    expect(sm.transition("PAUSED")).toBe(true);
    expect(sm.resume()).toBe(true);
    expect(sm.state).toBe("PLAYING");
    expect(sm.transition("REVEAL")).toBe(true);
    expect(sm.resume()).toBe(true);
    expect(sm.state).toBe("PLAYING");
    expect(sm.transition("GAME_OVER")).toBe(true);
    expect(sm.transition("COUNTDOWN")).toBe(true);
  });

  it("rejects illegal jumps", () => {
    const sm = new GameStateMachine();
    expect(sm.transition("PLAYING")).toBe(false); // HOME -> PLAYING skip countdown
    expect(sm.transition("GAME_OVER")).toBe(false);
    expect(sm.state).toBe("HOME");
    sm.transition("COUNTDOWN");
    expect(sm.transition("PAUSED")).toBe(false); // cannot pause during countdown via machine
    sm.transition("PLAYING");
    expect(sm.transition("COUNTDOWN")).toBe(false); // PLAYING -> COUNTDOWN not allowed (must pause/game over first)
  });

  it("cannot shoot in non-playing states (gameplayLive gate)", () => {
    expect(gameplayLive("PLAYING")).toBe(true);
    for (const s of ["HOME", "COUNTDOWN", "PAUSED", "REVEAL", "GAME_OVER"] as const) {
      expect(gameplayLive(s)).toBe(false);
    }
  });

  it("resume only works from PAUSED/REVEAL", () => {
    const sm = new GameStateMachine();
    expect(sm.resume()).toBe(false);
    sm.transition("COUNTDOWN");
    sm.transition("PLAYING");
    expect(sm.resume()).toBe(false);
  });

  it("fires onChange with from/to", () => {
    const sm = new GameStateMachine();
    const seen: string[] = [];
    sm.onChange = (from, to) => seen.push(`${from}->${to}`);
    sm.transition("COUNTDOWN");
    sm.transition("PLAYING");
    sm.transition("PAUSED");
    expect(seen).toEqual(["HOME->COUNTDOWN", "COUNTDOWN->PLAYING", "PLAYING->PAUSED"]);
  });

  it("game over can only fire once from PLAYING", () => {
    const sm = new GameStateMachine();
    const spy = vi.fn();
    sm.onChange = spy;
    sm.transition("COUNTDOWN");
    sm.transition("PLAYING");
    expect(sm.transition("GAME_OVER")).toBe(true);
    expect(sm.transition("GAME_OVER")).toBe(true); // self-transition no-op success
    expect(spy.mock.calls.filter((c) => c[1] === "GAME_OVER")).toHaveLength(1);
  });
});
