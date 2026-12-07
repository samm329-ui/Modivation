import { describe, it, expect } from "vitest";
import { getCompositionProfile } from "../src/game/systems/Composition";
import { DIFFICULTIES } from "../src/game/config/GameConfig";

describe("responsive composition profiles", () => {
  it("bands map to the specified breakpoints", () => {
    expect(getCompositionProfile(320, 568).name).toBe("narrow-mobile");
    expect(getCompositionProfile(360, 640).name).toBe("narrow-mobile");
    expect(getCompositionProfile(375, 667).name).toBe("standard-mobile");
    expect(getCompositionProfile(390, 844).name).toBe("standard-mobile");
    expect(getCompositionProfile(412, 915).name).toBe("standard-mobile");
    expect(getCompositionProfile(430, 932).name).toBe("standard-mobile");
    expect(getCompositionProfile(431, 800).name).toBe("large-mobile");
    expect(getCompositionProfile(600, 900).name).toBe("large-mobile");
    expect(getCompositionProfile(768, 1024).name).toBe("tablet");
    expect(getCompositionProfile(1366, 768).name).toBe("desktop");
    expect(getCompositionProfile(1920, 1080).name).toBe("desktop");
    expect(getCompositionProfile(568, 320).name).toBe("mobile-landscape");
    expect(getCompositionProfile(844, 390).name).toBe("mobile-landscape");
    expect(getCompositionProfile(932, 430).name).toBe("mobile-landscape");
  });

  it("portrait phone profiles meet the initial layout targets", () => {
    for (const [w, h] of [
      [320, 568],
      [375, 667],
      [412, 915],
      [430, 932],
      [500, 900],
    ] as const) {
      const p = getCompositionProfile(w, h);
      // Character left offset 3–6% of viewport width.
      expect(p.offsetXFrac).toBeGreaterThanOrEqual(0.03);
      expect(p.offsetXFrac).toBeLessThanOrEqual(0.06);
      // Bottom safe margin 2–4% of gameplay height.
      expect(p.bottomMarginFrac).toBeGreaterThanOrEqual(0.02);
      expect(p.bottomMarginFrac).toBeLessThanOrEqual(0.04);
      // Balloon diameter ~12–14% of viewport width on portrait phones.
      expect(p.balloonDiameterFracW).toBeGreaterThanOrEqual(0.12);
      expect(p.balloonDiameterFracW).toBeLessThanOrEqual(0.14);
      // HUD fallback estimate stays compact on phones.
      expect(p.hudFrac).toBeLessThanOrEqual(0.22);
      // Visible figure ≈ 0.865 × canvas frac → ~27–31% of gameplay height (reduced 8-12%).
      const visibleFrac = p.characterCanvasFrac * 0.865;
      expect(visibleFrac).toBeGreaterThanOrEqual(0.26);
      expect(visibleFrac).toBeLessThanOrEqual(0.32);
      // Character width capped under 46% of viewport width so targets stay >=45%W clear.
      expect(p.maxWidthFrac).toBeLessThanOrEqual(0.46);
    }
  });

  it("landscape phones use width-independent balloon sizing", () => {
    const p = getCompositionProfile(844, 390);
    expect(p.balloonDiameterFracW).toBeLessThan(0.1);
    expect(p.offsetXFrac).toBeGreaterThanOrEqual(0.03);
  });

  it("simultaneous-balloon caps match the 3/4/5 mobile baseline", () => {
    expect(DIFFICULTIES.easy.maxActiveBalloons).toBe(3);
    expect(DIFFICULTIES.normal.maxActiveBalloons).toBe(4);
    expect(DIFFICULTIES.hard.maxActiveBalloons).toBe(5);
  });
});
