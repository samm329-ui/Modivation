import { BASE_POINTS, multiplierForStreak } from "../config/GameConfig";

/**
 * Pure scoring/statistics logic (no Phaser, no DOM) — fully unit-tested.
 *
 * Rules (extended spec §4, §8):
 * - Successful hit: streak +1 first, award = BASE * combo multiplier * difficulty multiplier.
 * - Missed shot: combo resets, no points deducted.
 * - Escaped balloon: recorded separately, combo does NOT reset (correction pass), no points deducted.
 * - Empty-space tap: no shot is fired, so nothing is recorded here.
 * - accuracy = hits / shotsFired * 100 (0 shots -> 0, never NaN).
 */
export interface SessionStats {
  shotsFired: number;
  hits: number;
  misses: number;
  escaped: number;
  score: number;
  streak: number;
  highestCombo: number; // highest multiplier reached (1, 2, 3 or 5)
  promisesRevealed: number;
  controversiesRevealed: number;
}

export function freshStats(): SessionStats {
  return {
    shotsFired: 0,
    hits: 0,
    misses: 0,
    escaped: 0,
    score: 0,
    streak: 0,
    highestCombo: 1,
    promisesRevealed: 0,
    controversiesRevealed: 0,
  };
}

export function accuracyOf(s: SessionStats): number {
  if (s.shotsFired <= 0) return 0;
  return (s.hits / s.shotsFired) * 100;
}

/** Performance rating. Master requires a minimum shot volume (no 1-shot100%). */
export function performanceRating(s: SessionStats): string {
  const acc = accuracyOf(s);
  if (acc >= 90 && s.shotsFired >= 15) return "MASTER SHARPSHOOTER";
  if (acc >= 75 && s.shotsFired >= 10) return "EXPERT ARCHER";
  if (acc >= 60 && s.shotsFired >= 8) return "SKILLED ARCHER";
  if (acc >= 40) return "BALLOON HUNTER";
  return "BEGINNER";
}

export class ScoreManager {
  stats: SessionStats = freshStats();
  /** Game-time (ms) of the last successful hit, for the 2.5s combo expiry. */
  lastHitAtMs = -Infinity;
  onScoreChanged: ((stats: SessionStats, award: number, multiplier: number) => void) | null = null;

  reset(): void {
    this.stats = freshStats();
    this.lastHitAtMs = -Infinity;
  }

  registerShotFired(): void {
    this.stats.shotsFired += 1;
  }

  /** Returns points awarded. Idempotency (once per balloon) is enforced by callers. */
  registerHit(nowMs: number, isControversy = false, difficultyMultiplier = 1): number {
    const s = this.stats;
    s.hits += 1;
    s.streak += 1;
    const mult = multiplierForStreak(s.streak);
    const award = BASE_POINTS * mult * Math.max(1, difficultyMultiplier);
    s.score += award;
    if (mult > s.highestCombo) s.highestCombo = mult;
    this.lastHitAtMs = nowMs;
    if (isControversy) s.controversiesRevealed += 1;
    else s.promisesRevealed += 1;
    this.onScoreChanged?.(s, award, mult);
    return award;
  }

  registerMiss(): void {
    this.stats.misses += 1;
    this.stats.streak = 0;
    this.onScoreChanged?.(this.stats, 0, 1);
  }

  /**
   * Correction pass: an escaped balloon is recorded separately and does NOT
   * reset the streak — only a missed shot or the 2.5 s inactivity window does.
   * (An escape means the player never fired at that balloon.)
   */
  registerEscape(): void {
    this.stats.escaped += 1;
    this.onScoreChanged?.(this.stats, 0, this.currentMultiplier());
  }

  currentMultiplier(): number {
    return multiplierForStreak(this.stats.streak);
  }

  /** Combo expiry: 2.5s without a successful hit resets the streak. */
  expireComboIfStale(nowMs: number, windowMs = 2500): boolean {
    if (this.stats.streak > 0 && nowMs - this.lastHitAtMs > windowMs) {
      this.stats.streak = 0;
      this.onScoreChanged?.(this.stats, 0, 1);
      return true;
    }
    return false;
  }

  accuracy(): number {
    return accuracyOf(this.stats);
  }
}
