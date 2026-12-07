/**
 * Responsive composition profiles (pure math — unit tested).
 *
 * One virtual canvas coordinate system (the Phaser RESIZE canvas, in CSS
 * pixels) plus an explicit profile per breakpoint band. The character rig,
 * balloon simulation and shooting physics are identical across profiles —
 * only presentation/composition changes:
 *
 *   narrow-mobile    320–374px wide, portrait
 *   standard-mobile  375–430px wide, portrait
 *   large-mobile     431–600px wide, portrait
 *   tablet           601–1024px (or a short-side ≥ 601 portrait)
 *   desktop          wide landscape over tablet sizes
 *   mobile-landscape phones rotated (short viewport height, wide aspect)
 *
 * Initial targets (mobile): character left offset 4–6% of viewport width,
 * bottom safe margin 12–18 CSS px, character height ~30–33% of usable
 * gameplay height and width <= 56% of viewport width, balloon diameter
 * clamp(40px, 13vw, 58px) (~12–14% of viewport width), HUD compact so the
 * shooting corridor owns the screen. `characterCanvasFrac` is expressed
 * against the rig's design-canvas height so the *visible* figure lands
 * at roughly 0.865× that fraction of gameplay height.
 */
export type CompositionName =
  | "narrow-mobile"
  | "standard-mobile"
  | "large-mobile"
  | "tablet"
  | "desktop"
  | "mobile-landscape";

export interface CompositionProfile {
  name: CompositionName;
  /** Rig scale fraction: DESIGN_CONTENT.height scaled to this share of gameplay height. */
  characterCanvasFrac: number;
  /** Maximum character bounding-box width share of viewport width (portrait fit). */
  maxWidthFrac: number;
  /** Character left offset as a fraction of viewport width. */
  offsetXFrac: number;
  /** Margin below the character's feet as a fraction of gameplay height. */
  bottomMarginFrac: number;
  /**
   * Balloon rendered diameter as a fraction of viewport width on portrait
   * mobile (~0.13 => 13vw, clamped 40..58px). Desktop uses height-based sizing;
   * landscape phones use a smaller width fraction proportionate to height.
   */
  balloonDiameterFracW: number;
  /** Fallback HUD-bottom estimate (fraction of viewport height) when the DOM HUD can't be measured. */
  hudFrac: number;
}

const PROFILES: Record<CompositionName, CompositionProfile> = {
  "narrow-mobile": {
    name: "narrow-mobile",
    characterCanvasFrac: 0.325,
    maxWidthFrac: 0.44,
    offsetXFrac: 0.035,
    bottomMarginFrac: 0.025,
    balloonDiameterFracW: 0.125,
    hudFrac: 0.22,
  },
  "standard-mobile": {
    name: "standard-mobile",
    characterCanvasFrac: 0.325,
    maxWidthFrac: 0.44,
    offsetXFrac: 0.035,
    bottomMarginFrac: 0.025,
    balloonDiameterFracW: 0.125,
    hudFrac: 0.21,
  },
  "large-mobile": {
    name: "large-mobile",
    characterCanvasFrac: 0.325,
    maxWidthFrac: 0.44,
    offsetXFrac: 0.035,
    bottomMarginFrac: 0.025,
    balloonDiameterFracW: 0.125,
    hudFrac: 0.2,
  },
  tablet: {
    name: "tablet",
    characterCanvasFrac: 0.38,
    maxWidthFrac: 0.52,
    offsetXFrac: 0.045,
    bottomMarginFrac: 0.025,
    balloonDiameterFracW: 0.1,
    hudFrac: 0.2,
  },
  desktop: {
    name: "desktop",
    characterCanvasFrac: 0.54,
    maxWidthFrac: 0.45,
    offsetXFrac: 0.02,
    bottomMarginFrac: 0.02,
    balloonDiameterFracW: 0.11,
    hudFrac: 0.24,
  },
  "mobile-landscape": {
    name: "mobile-landscape",
    characterCanvasFrac: 0.44,
    maxWidthFrac: 0.45,
    offsetXFrac: 0.04,
    bottomMarginFrac: 0.03,
    balloonDiameterFracW: 0.065,
    hudFrac: 0.32,
  },
};

/** Pick the composition profile for a viewport (CSS px). */
export function getCompositionProfile(viewWidth: number, viewHeight: number): CompositionProfile {
  const w = Math.max(1, viewWidth);
  const h = Math.max(1, viewHeight);
  const aspect = w / h;
  // Rotated phone: wide but short — composition follows the short height.
  if (aspect >= 1.1 && h <= 500) return PROFILES["mobile-landscape"];
  if (aspect < 1.1) {
    if (w < 375) return PROFILES["narrow-mobile"];
    if (w <= 430) return PROFILES["standard-mobile"];
    if (w <= 600) return PROFILES["large-mobile"];
    return PROFILES.tablet;
  }
  // Landscape: tablet-class short side or large width keeps desktop framing.
  if (w <= 1024 && Math.min(w, h) < 601) return PROFILES.tablet;
  return PROFILES.desktop;
}
