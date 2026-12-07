/**
 * Central, editable gameplay configuration (PRD §11, extended design §2).
 * Every tunable lives here — changing balance should never require touching
 * entity/scene logic.
 */

export type Difficulty = "easy" | "normal" | "hard";

export interface DifficultyConfig {
  label: string;
  /** Applied to every hit award. Matches the 1× / 2× / 3× shown on the home screen. */
  scoreMultiplier: number;
  initialSpawnIntervalMs: number;
  minSpawnIntervalMs: number;
  initialBalloonSpeed: number; // px/s at progress 0
  maxBalloonSpeed: number; // px/s at progress 1
  maxActiveBalloons: number;
  balloonScale: number; // relative to base (easy = larger targets)
  groupSpawnChance: number; // chance (after 35s) to spawn a 2nd balloon with a spawn
}

export const GAME_DURATION_SECONDS = 60;
export const BASE_POINTS = 10;
export const COMBO_RESET_MS = 2500;
export const COMBO_TIERS = [
  { minStreak: 10, multiplier: 5, label: "×5" },
  { minStreak: 6, multiplier: 3, label: "×3" },
  { minStreak: 3, multiplier: 2, label: "×2" },
];

export const MAX_ACTIVE_ARROWS = 4;
export const ARROW_BASE_SPEED = 950; // px/s, scaled by screen size at runtime
export const ARROW_MAX_TURN_RATE = 6.5; // rad/s — smooth steering, no snap turns
export const ARROW_LIFETIME_MS = 1800;

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    label: "Easy",
    scoreMultiplier: 1,
    initialSpawnIntervalMs: 2000,
    minSpawnIntervalMs: 1500,
    initialBalloonSpeed: 50,
    maxBalloonSpeed: 120,
    maxActiveBalloons: 3,
    balloonScale: 1.18,
    groupSpawnChance: 0,
  },
  normal: {
    label: "Normal",
    scoreMultiplier: 2,
    initialSpawnIntervalMs: 1500,
    minSpawnIntervalMs: 1000,
    initialBalloonSpeed: 70,
    maxBalloonSpeed: 180,
    maxActiveBalloons: 4,
    balloonScale: 1.0,
    groupSpawnChance: 0.1,
  },
  hard: {
    label: "Hard",
    scoreMultiplier: 3,
    initialSpawnIntervalMs: 1100,
    minSpawnIntervalMs: 800,
    initialBalloonSpeed: 90,
    maxBalloonSpeed: 240,
    maxActiveBalloons: 5,
    balloonScale: 0.86,
    groupSpawnChance: 0.18,
  },
};

export const STORAGE_KEYS = {
  bestScore: "modiPromisePop.bestScore",
  bestScoreByDifficulty: "modiPromisePop.bestScoreByDifficulty",
  bestAccuracy: "modiPromisePop.bestAccuracy",
  highestCombo: "modiPromisePop.highestCombo",
  gamesPlayed: "modiPromisePop.gamesPlayed",
  totalHits: "modiPromisePop.totalHits",
  totalMisses: "modiPromisePop.totalMisses",
  totalEscaped: "modiPromisePop.totalEscaped",
  preferredDifficulty: "modiPromisePop.preferredDifficulty",
  soundEnabled: "modiPromisePop.soundEnabled",
  tutorialSeen: "modiPromisePop.tutorialSeen",
} as const;

/** Combo multiplier for a given consecutive-hit streak (streak already incremented). */
export function multiplierForStreak(streak: number): number {
  for (const tier of COMBO_TIERS) {
    if (streak >= tier.minStreak) return tier.multiplier;
  }
  return 1;
}
