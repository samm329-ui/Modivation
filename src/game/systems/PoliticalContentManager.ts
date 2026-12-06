import {
  POLITICAL_CARDS,
  isPublishable,
  type PoliticalCard,
} from "../../data/political-content";
import type { SeededRandom } from "./SeededRandom";

/**
 * Weighted, non-repeating selection of reveal cards (extended spec §7).
 * - Commitments and controversies live in separate pools (never mixed up).
 * - Target mix ≈ 80% commitments / 20% controversies.
 * - No card repeats within a session until its pool is exhausted, then the
 *   pool refills (reshuffled). If no publishable controversy exists, a
 *   commitment is used instead — silently and safely.
 * - Draft/expired cards can never be drawn (isPublishable gate).
 */
export class PoliticalContentManager {
  private commitments: PoliticalCard[] = [];
  private controversies: PoliticalCard[] = [];
  private usedCommitments = new Set<string>();
  private usedControversies = new Set<string>();
  private readonly controversyWeight = 0.2;

  constructor(
    private rng: SeededRandom,
    private todayIso: string,
    cards: PoliticalCard[] = POLITICAL_CARDS,
  ) {
    const publishable = cards.filter((c) => isPublishable(c, todayIso));
    this.commitments = publishable.filter((c) => c.type !== "current_controversy");
    this.controversies = publishable.filter((c) => c.type === "current_controversy");
  }

  resetSession(): void {
    this.usedCommitments.clear();
    this.usedControversies.clear();
  }

  get commitmentCount(): number {
    return this.commitments.length;
  }
  get controversyCount(): number {
    return this.controversies.length;
  }

  private draw(pool: PoliticalCard[], used: Set<string>): PoliticalCard | null {
    if (pool.length === 0) return null;
    let available = pool.filter((c) => !used.has(c.id));
    if (available.length === 0) {
      used.clear();
      available = pool;
    }
    const card = this.rng.pick(available);
    used.add(card.id);
    return card;
  }

  next(): PoliticalCard | null {
    const wantControversy = this.controversies.length > 0 && this.rng.next() < this.controversyWeight;
    if (wantControversy) {
      const card = this.draw(this.controversies, this.usedControversies);
      if (card) return card;
    }
    return this.draw(this.commitments, this.usedCommitments);
  }
}

/** Today as YYYY-MM-DD (local), for publishability/expiry checks. */
export function todayIsoLocal(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
