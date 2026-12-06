/**
 * Formal game-state machine (PRD §14 + extended spec §4.1).
 * States: HOME → COUNTDOWN → PLAYING ⇄ PAUSED / REVEAL → GAME_OVER → (replay: COUNTDOWN | home: HOME)
 * Invalid transitions are rejected (return false) — game code must check.
 */
export type GameState = "HOME" | "COUNTDOWN" | "PLAYING" | "PAUSED" | "REVEAL" | "GAME_OVER";

const TRANSITIONS: Record<GameState, GameState[]> = {
  HOME: ["COUNTDOWN"],
  COUNTDOWN: ["PLAYING", "HOME"],
  PLAYING: ["PAUSED", "REVEAL", "GAME_OVER", "HOME"],
  PAUSED: ["PLAYING", "COUNTDOWN", "HOME"],
  REVEAL: ["PLAYING", "HOME"],
  GAME_OVER: ["COUNTDOWN", "HOME"],
};

export class GameStateMachine {
  state: GameState = "HOME";
  /** State to return to when REVEAL (or PAUSED) closes. */
  resumeState: GameState = "PLAYING";
  onChange: ((from: GameState, to: GameState) => void) | null = null;

  canTransitionTo(next: GameState): boolean {
    if (next === this.state) return true;
    return TRANSITIONS[this.state].includes(next);
  }

  transition(next: GameState): boolean {
    if (!this.canTransitionTo(next)) return false;
    const from = this.state;
    if (next === "REVEAL" || next === "PAUSED") this.resumeState = from;
    this.state = next;
    if (from !== next) this.onChange?.(from, next);
    return true;
  }

  /** From PAUSED/REVEAL back to the remembered active state. */
  resume(): boolean {
    if (this.state !== "PAUSED" && this.state !== "REVEAL") return false;
    return this.transition(this.resumeState);
  }

  force(state: GameState): void {
    const from = this.state;
    this.state = state;
    if (from !== state) this.onChange?.(from, state);
  }

  get isPlaying(): boolean {
    return this.state === "PLAYING";
  }
}

/** Whether gameplay input/timers may run in a given state. */
export function gameplayLive(state: GameState): boolean {
  return state === "PLAYING";
}
