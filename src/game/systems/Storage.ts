import { STORAGE_KEYS, type Difficulty } from "../config/GameConfig";

/**
 * LocalStorage persistence (PRD §15): best score + statistics + preferences
 * only. Everything is wrapped in try/catch — if storage is unavailable or
 * corrupted the game runs on in-memory values.
 */
export interface LifetimeStats {
  bestScore: number;
  bestScoreByDifficulty: Partial<Record<Difficulty, number>>;
  bestAccuracy: number;
  highestCombo: number;
  gamesPlayed: number;
  totalHits: number;
  totalMisses: number;
  totalEscaped: number;
  preferredDifficulty: Difficulty;
  soundEnabled: boolean;
  tutorialSeen: boolean;
}

export function defaultLifetimeStats(): LifetimeStats {
  return {
    bestScore: 0,
    bestScoreByDifficulty: {},
    bestAccuracy: 0,
    highestCombo: 1,
    gamesPlayed: 0,
    totalHits: 0,
    totalMisses: 0,
    totalEscaped: 0,
    preferredDifficulty: "normal",
    soundEnabled: true,
    tutorialSeen: false,
  };
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function safeGet(store: StorageLike, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(store: StorageLike, key: string, value: string): void {
  try {
    store.setItem(key, value);
  } catch {
    /* storage unavailable — game continues in-memory */
  }
}
function readNumber(store: StorageLike, key: string, fallback: number): number {
  const raw = safeGet(store, key);
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function readBool(store: StorageLike, key: string, fallback: boolean): boolean {
  const raw = safeGet(store, key);
  if (raw === "true") return true;
  if (raw === "false") return false;
  return fallback;
}

export class GameStorage {
  private stats: LifetimeStats;

  constructor(private store: StorageLike | null = defaultStore()) {
    this.stats = this.load();
  }

  private load(): LifetimeStats {
    const d = defaultLifetimeStats();
    if (!this.store) return d;
    const s = this.store;
    let byDiff: Partial<Record<Difficulty, number>> = {};
    try {
      const raw = safeGet(s, STORAGE_KEYS.bestScoreByDifficulty);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        for (const k of ["easy", "normal", "hard"] as Difficulty[]) {
          const v = parsed[k];
          if (typeof v === "number" && Number.isFinite(v) && v >= 0) byDiff[k] = v;
        }
      }
    } catch {
      byDiff = {};
    }
    const diffRaw = safeGet(s, STORAGE_KEYS.preferredDifficulty);
    const difficulty: Difficulty =
      diffRaw === "easy" || diffRaw === "hard" || diffRaw === "normal" ? diffRaw : d.preferredDifficulty;
    return {
      bestScore: readNumber(s, STORAGE_KEYS.bestScore, d.bestScore),
      bestScoreByDifficulty: byDiff,
      bestAccuracy: readNumber(s, STORAGE_KEYS.bestAccuracy, d.bestAccuracy),
      highestCombo: Math.max(1, readNumber(s, STORAGE_KEYS.highestCombo, d.highestCombo)),
      gamesPlayed: readNumber(s, STORAGE_KEYS.gamesPlayed, d.gamesPlayed),
      totalHits: readNumber(s, STORAGE_KEYS.totalHits, d.totalHits),
      totalMisses: readNumber(s, STORAGE_KEYS.totalMisses, d.totalMisses),
      totalEscaped: readNumber(s, STORAGE_KEYS.totalEscaped, d.totalEscaped),
      preferredDifficulty: difficulty,
      soundEnabled: readBool(s, STORAGE_KEYS.soundEnabled, d.soundEnabled),
      tutorialSeen: readBool(s, STORAGE_KEYS.tutorialSeen, d.tutorialSeen),
    };
  }

  get(): LifetimeStats {
    return this.stats;
  }

  setSoundEnabled(enabled: boolean): void {
    this.stats.soundEnabled = enabled;
    if (this.store) safeSet(this.store, STORAGE_KEYS.soundEnabled, String(enabled));
  }

  setTutorialSeen(): void {
    this.stats.tutorialSeen = true;
    if (this.store) safeSet(this.store, STORAGE_KEYS.tutorialSeen, "true");
  }

  setPreferredDifficulty(d: Difficulty): void {
    this.stats.preferredDifficulty = d;
    if (this.store) safeSet(this.store, STORAGE_KEYS.preferredDifficulty, d);
  }

  /**
   * Record a finished run. Returns { isNewBest } where best is overall best.
   */
  recordRun(run: {
    difficulty: Difficulty;
    score: number;
    accuracy: number;
    highestCombo: number;
    hits: number;
    misses: number;
    escaped: number;
  }): { isNewBest: boolean } {
    const s = this.stats;
    const isNewBest = run.score > s.bestScore;
    if (isNewBest) s.bestScore = run.score;
    const prevDiffBest = s.bestScoreByDifficulty[run.difficulty] ?? 0;
    if (run.score > prevDiffBest) s.bestScoreByDifficulty[run.difficulty] = run.score;
    s.bestAccuracy = Math.max(s.bestAccuracy, run.accuracy);
    s.highestCombo = Math.max(s.highestCombo, run.highestCombo);
    s.gamesPlayed += 1;
    s.totalHits += run.hits;
    s.totalMisses += run.misses;
    s.totalEscaped += run.escaped;
    this.persist();
    return { isNewBest };
  }

  private persist(): void {
    if (!this.store) return;
    const s = this.store;
    const t = this.stats;
    safeSet(s, STORAGE_KEYS.bestScore, String(t.bestScore));
    safeSet(s, STORAGE_KEYS.bestScoreByDifficulty, JSON.stringify(t.bestScoreByDifficulty));
    safeSet(s, STORAGE_KEYS.bestAccuracy, String(t.bestAccuracy));
    safeSet(s, STORAGE_KEYS.highestCombo, String(t.highestCombo));
    safeSet(s, STORAGE_KEYS.gamesPlayed, String(t.gamesPlayed));
    safeSet(s, STORAGE_KEYS.totalHits, String(t.totalHits));
    safeSet(s, STORAGE_KEYS.totalMisses, String(t.totalMisses));
    safeSet(s, STORAGE_KEYS.totalEscaped, String(t.totalEscaped));
    safeSet(s, STORAGE_KEYS.preferredDifficulty, t.preferredDifficulty);
    safeSet(s, STORAGE_KEYS.soundEnabled, String(t.soundEnabled));
    safeSet(s, STORAGE_KEYS.tutorialSeen, String(t.tutorialSeen));
  }
}

function defaultStore(): StorageLike | null {
  try {
    const ls = globalThis.localStorage;
    const probe = "__modiPromisePop_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}
