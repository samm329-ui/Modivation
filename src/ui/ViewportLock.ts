/**
 * Keeps the app pinned to the *visual* viewport.
 *
 * Why this exists:
 * The game is sized from the CSS layout viewport (`#app { position: fixed;
 * inset: 0; height: 100dvh }`), and Phaser's Scale Manager (RESIZE mode) sizes
 * the canvas from its parent's `getBoundingClientRect()`. On most phones that
 * is exactly what the user sees, but not on all of them:
 *
 *  - Some OEM browsers (Vivo's default browser, UC, older WebViews, …) apply
 *    their own page zoom / "fit to screen" scaling even when the viewport meta
 *    asks for `initial-scale=1`.
 *  - Accessibility settings ("force enable zoom") make browsers ignore
 *    `maximum-scale=1, user-scalable=no`.
 *  - Browsers whose bottom toolbar overlays the page can report a layout
 *    viewport taller than the visible area when `dvh` is unsupported.
 *
 * In all of those cases the layout viewport stays large while the *visual*
 * viewport is smaller. The canvas is drawn for the large one, so the bottom of
 * the scene (the character's feet) ends up below the visible area and the user
 * sees a "zoomed in" app with cut-off legs.
 *
 * `window.visualViewport` is the only API that reports what is actually
 * visible (in layout CSS px, including the zoom scale), so we lock `#app` to
 * it. When the browser zooms, the app re-lays out to the visible rectangle
 * instead of hanging off its bottom/right edges.
 */
export function installViewportLock(app: HTMLElement): () => void {
  const vv = window.visualViewport;
  if (!vv) return () => {};

  let raf = 0;

  const sync = (): void => {
    raf = 0;
    // visualViewport.width/height are already in layout CSS px (they shrink
    // as the page zoom grows), so they can be written to the app directly.
    const width = Math.round(vv.width);
    const height = Math.round(vv.height);
    const left = Math.round(vv.offsetLeft);
    const top = Math.round(vv.offsetTop);
    if (width <= 0 || height <= 0) return;

    const style = app.style;
    const nextWidth = `${width}px`;
    const nextHeight = `${height}px`;
    const nextLeft = `${left}px`;
    const nextTop = `${top}px`;
    if (
      style.width === nextWidth &&
      style.height === nextHeight &&
      style.left === nextLeft &&
      style.top === nextTop
    ) {
      return;
    }

    style.width = nextWidth;
    style.height = nextHeight;
    style.left = nextLeft;
    style.top = nextTop;

    // Phaser's Scale Manager only re-measures its parent on window resize;
    // notify it so the canvas follows the new visible rectangle.
    window.dispatchEvent(new Event("resize"));
  };

  const schedule = (): void => {
    if (raf !== 0) return;
    raf = requestAnimationFrame(sync);
  };

  vv.addEventListener("resize", schedule);
  vv.addEventListener("scroll", schedule);
  window.addEventListener("orientationchange", schedule);
  window.addEventListener("pageshow", schedule);
  schedule();

  return () => {
    if (raf !== 0) cancelAnimationFrame(raf);
    vv.removeEventListener("resize", schedule);
    vv.removeEventListener("scroll", schedule);
    window.removeEventListener("orientationchange", schedule);
    window.removeEventListener("pageshow", schedule);
  };
}
