import { DIFFICULTIES, type Difficulty, type DifficultyConfig } from "../config/GameConfig";

/**
 * Difficulty progression (extended spec §3): eased interpolation between
 * initial and minimum spawn intervals / balloon speeds across the 60s.
 * Pure logic — unit tested at every stage boundary.
 */
export class DifficultyManager {
  readonly config: DifficultyConfig;
  difficulty: Difficulty;

  constructor(difficulty: Difficulty) {
    this.difficulty = difficulty;
    this.config = DIFFICULTIES[difficulty];
  }

  setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
  }

  private eased(progress: number): number {
    const p = Math.min(1, Math.max(0, progress));
    return p * p;
  }

  /** Current spawn interval (ms) at elapsed-seconds progress. */
  spawnIntervalAt(elapsedSeconds: number, durationSeconds: number): number {
    const e = this.eased(elapsedSeconds / durationSeconds);
    const c = this.config;
    return c.initialSpawnIntervalMs - (c.initialSpawnIntervalMs - c.minSpawnIntervalMs) * e;
  }

  /** Balloon upward speed (px/s) at elapsed-seconds progress. */
  balloonSpeedAt(elapsedSeconds: number, durationSeconds: number): number {
    const e = this.eased(elapsedSeconds / durationSeconds);
    const c = this.config;
    return c.initialBalloonSpeed + (c.maxBalloonSpeed - c.initialBalloonSpeed) * e;
  }

  /** Stage label for HUD/debug: Opening / Build-up / Acceleration / Pressure / Final rush. */
  stageAt(elapsedSeconds: number): string {
    if (elapsedSeconds < 10) return "Opening";
    if (elapsedSeconds < 20) return "Build-up";
    if (elapsedSeconds < 35) return "Acceleration";
    if (elapsedSeconds < 50) return "Pressure";
    return "Final rush";
  }

  /** Whether an extra grouped balloon may spawn now (only in the intense stages). */
  wantsGroupSpawn(elapsedSeconds: number, activeBalloons: number, roll: number): boolean {
    if (elapsedSeconds < 35) return false;
    if (activeBalloons >= this.config.maxActiveBalloons - 1) return false;
    return roll < this.config.groupSpawnChance;
  }
}
