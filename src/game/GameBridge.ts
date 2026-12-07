import type { PoliticalCard } from "../data/political-content";
import type { Difficulty } from "./config/GameConfig";
import type { GameState } from "./systems/GameStateMachine";
import type { SessionStats } from "./systems/ScoreManager";

export interface HudSnapshot {
  stats: SessionStats;
  remainingMs: number;
  durationMs: number;
  difficulty: Difficulty;
}

export interface RunResult {
  difficulty: Difficulty;
  score: number;
  accuracy: number;
  hits: number;
  misses: number;
  escaped: number;
  highestCombo: number;
  promisesRevealed: number;
  controversiesRevealed: number;
  shotsFired: number;
}

/** Callbacks from the Phaser scene into the DOM application controller. */
export interface SceneHooks {
  onLoadProgress: (percent: number) => void;
  onLoadFailed: (missingKeys: string[]) => void;
  onBalloonFallback?: () => void;
  onReady?: () => void;
  onStateChange: (state: GameState) => void;
  onHud: (hud: HudSnapshot) => void;
  onReveal: (card: PoliticalCard) => void;
  onComboTier: (multiplier: number) => void;
  onHaptic?: (pattern: number | number[]) => void;
  onGameOver: (result: RunResult) => void;
}
