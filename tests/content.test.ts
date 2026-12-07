import { describe, it, expect } from "vitest";
import {
  POLITICAL_CARDS,
  isPublishable,
  toPoliticalReveal,
  type PoliticalCard,
} from "../src/data/political-content";
import { PoliticalContentManager } from "../src/game/systems/PoliticalContentManager";
import { SeededRandom } from "../src/game/systems/SeededRandom";

const TODAY = "2026-12-06";

function mgr(seed = 42, today = TODAY, cards: PoliticalCard[] = POLITICAL_CARDS) {
  return new PoliticalContentManager(new SeededRandom(seed), today, cards);
}

describe("political content dataset (POL tests)", () => {
  it("POL-001/002/009/010: every published card has source URL, date, title, valid status", () => {
    const published = POLITICAL_CARDS.filter((c) => isPublishable(c, TODAY));
    expect(published.length).toBeGreaterThanOrEqual(18);
    for (const c of published) {
      expect(c.title.trim().length).toBeGreaterThan(0);
      expect(c.sourceUrl).toMatch(/^https:\/\//);
      expect(c.sourceYear).toBeGreaterThanOrEqual(2014);
      expect(c.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.reviewStatus).toBe("verified");
      expect(c.originalCommitment.length).toBeGreaterThan(20);
      expect(c.evidence.length).toBeGreaterThanOrEqual(1);
      const reveal = toPoliticalReveal(c);
      expect(reveal.title.length).toBeGreaterThan(0);
      expect(reveal.title.length).toBeLessThanOrEqual(28);
      expect(reveal.shortGameplayText.length).toBeGreaterThan(10);
      expect(reveal.shortGameplayText.length).toBeLessThanOrEqual(70);
      expect(reveal.fullExplanation.length).toBeGreaterThan(20);
    }
  });

  it("POL-003: draft cards are never publishable", () => {
    const draft = POLITICAL_CARDS.find((c) => c.id.includes("DRAFT"));
    expect(draft).toBeDefined();
    expect(isPublishable(draft!, TODAY)).toBe(false);
    const drawnIds: string[] = [];
    const m = mgr(7);
    for (let i = 0; i < 60; i++) drawnIds.push(m.next()!.id);
    expect(drawnIds).not.toContain(draft!.id);
  });

  it("POL-004: expired controversies are not publishable as current", () => {
    const expired: PoliticalCard = {
      ...POLITICAL_CARDS.find((c) => c.type === "current_controversy")!,
      reviewBy: "2020-01-01",
    };
    expect(isPublishable(expired, TODAY)).toBe(false);
    const m = mgr(3, TODAY, [expired]);
    expect(m.controversyCount).toBe(0);
  });

  it("POL-006: disputed cards carry both government and critical positions where claimed", () => {
    const published = POLITICAL_CARDS.filter((c) => isPublishable(c, TODAY));
    for (const c of published) {
      if (c.deliveryStatus === "disputed") {
        expect(c.governmentPosition, `${c.id} govt position`).toBeTruthy();
        expect(c.criticalAssessment, `${c.id} critical assessment`).toBeTruthy();
      }
      if (c.type === "current_controversy") {
        expect(c.governmentPosition, `${c.id} govt position`).toBeTruthy();
        expect(c.criticalAssessment, `${c.id} critical`).toBeTruthy();
      }
    }
  });

  it("commitments and controversies are separate pools", () => {
    const m = mgr(11);
    expect(m.commitmentCount).toBeGreaterThan(10);
    expect(m.controversyCount).toBeGreaterThanOrEqual(3);
    expect(m.commitmentCount + m.controversyCount).toBe(
      POLITICAL_CARDS.filter((c) => isPublishable(c, TODAY)).length,
    );
  });

  it("POL-008: no repeats within a session until the pool is exhausted", () => {
    const m = mgr(99);
    const seen = new Set<string>();
    // Draw commitments-only stream by using a manager with controversies removed.
    const commitmentsOnly = POLITICAL_CARDS.filter((c) => c.type !== "current_controversy");
    const m2 = mgr(99, TODAY, commitmentsOnly);
    const n = m2.commitmentCount;
    const drawn: string[] = [];
    for (let i = 0; i < n; i++) drawn.push(m2.next()!.id);
    expect(new Set(drawn).size).toBe(n);
    drawn.forEach((id) => seen.add(id));
    // After exhaustion the pool refills (all ids seen again eventually).
    const again = m2.next()!.id;
    expect(seen.has(again)).toBe(true);
  });

  it("falls back to commitments when no controversy exists (never null while commitments remain)", () => {
    const commitmentsOnly = POLITICAL_CARDS.filter((c) => c.type !== "current_controversy");
    const m = mgr(5, TODAY, commitmentsOnly);
    for (let i = 0; i < 30; i++) {
      const card = m.next();
      expect(card).not.toBeNull();
      expect(card!.type).not.toBe("current_controversy");
    }
  });

  it("weighted mix includes controversies at roughly the target rate", () => {
    const m = mgr(2026);
    let controversies = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      if (m.next()?.type === "current_controversy") controversies++;
    }
    const rate = controversies / N;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.32);
  });

  it("resetSession allows repeats again", () => {
    const commitmentsOnly = POLITICAL_CARDS.filter((c) => c.type !== "current_controversy").slice(0, 3);
    const m = mgr(1, TODAY, commitmentsOnly);
    const first = m.next()!.id;
    m.resetSession();
    // With 3-card pool all ids are reachable again across draws.
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) seen.add(m.next()!.id);
    expect(seen.has(first)).toBe(true);
    expect(seen.size).toBe(3);
  });
});
