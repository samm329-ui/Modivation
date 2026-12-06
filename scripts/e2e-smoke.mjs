// Browser smoke test (Playwright + system Edge/Chrome).
// Usage: npm run build && npm run preview (port 4173), then: node scripts/e2e-smoke.mjs
// Verifies: load without console errors, home screen, countdown, gameplay taps
// burst balloons & award score, pause/resume, game-over flow, rig-test mode,
// and mobile portrait layout. Screenshots land in ./qa-screenshots/.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "qa-screenshots");
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL ?? "http://localhost:4173";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const exe = process.env.BROWSER_EXE ?? (await import("node:fs").then((m) => (m.existsSync(EDGE) ? EDGE : CHROME)));

const results = [];
const check = (name, ok, extra = "") => {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
};

const browser = await chromium.launch({ executablePath: exe, headless: true });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(String(err)));

const waitLoaded = async (p) =>
  p.waitForFunction(
    () => document.getElementById("screen-loading")?.classList.contains("hidden-screen"),
    { timeout: 30000 },
  );
await page.goto(BASE, { waitUntil: "networkidle", timeout: 30000 });
await waitLoaded(page).catch(() => {});
await page.waitForTimeout(600);
await page.screenshot({ path: join(OUT, "01-home-desktop.png") });
check("home screen visible", await page.locator("#btn-start").isVisible());
check("loading screen hidden", await page.locator("#screen-loading").isHidden());
check("no console errors on load", errors.length === 0, errors.join(" | ").slice(0, 300));

const balloonPos = () =>
  page.evaluate(() => {
    const game = window.__mppGame;
    const scene = game?.scene?.getScene("Game");
    const bm = scene?.balloons;
    if (!bm) return null;
    const all = bm.all ?? [];
    const live = all.filter((b) => !b.destroyed);
    // Aim with lead: tap-anywhere ballistic shots must intercept moving targets.
    return live.map((b) => ({
      x: b.image.x + (b.velX ?? 0) * 0.45,
      y: b.image.y - b.image.displayHeight * 0.14 + (b.velY ?? 0) * 0.45,
    }));
  });

const hudText = () => page.evaluate(() => document.getElementById("hud-score")?.textContent ?? "?");

// --- start game (dismiss first-visit tutorial if shown)
if (await page.locator("#btn-howto-close").isVisible().catch(() => false)) {
  await page.locator("#btn-howto-close").click();
  await page.waitForTimeout(300);
}
await page.locator("#btn-start").click();
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, "02-countdown.png") });
check("countdown shown", await page.locator("#screen-countdown").isVisible());
await page.waitForTimeout(3600); // 3-2-1-GO (~3.2s)
check("HUD visible in play", await page.locator("#hud").isVisible());

// Tap-anywhere: firing into empty space must register a shot (and miss).
{
  const before = await page.evaluate(() => {
    const s = window.__mppGame?.scene?.getScene("Game");
    return s?.score?.stats?.shotsFired ?? -1;
  });
  await page.mouse.click(700, 320); // empty sky, no balloon required
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => {
    const s = window.__mppGame?.scene?.getScene("Game");
    return s?.score?.stats?.shotsFired ?? -1;
  });
  check("tap empty space fires a shot (no balloon tap required)", after > before, `shots ${before} -> ${after}`);
}

// --- tap balloons repeatedly and watch score rise
let score = 0;
let taps = 0;
let toastSeen = false;
const deadline = Date.now() + 45000;
while (Date.now() < deadline && taps < 40) {
  const positions = await balloonPos();
  if (positions && positions.length > 0) {
    const p = positions[0];
    await page.mouse.click(p.x, p.y);
    taps++;
    await page.waitForTimeout(500);
    score = Number(await hudText()) || 0;
    toastSeen =
      toastSeen ||
      (await page
        .locator("#reveal-ticker.visible")
        .isVisible()
        .catch(() => false));
    if (score >= 30 && toastSeen) break;
  } else {
    await page.waitForTimeout(400);
  }
}
await page.screenshot({ path: join(OUT, "03-gameplay.png") });
check("balloons tapped & score increased", score > 0, `taps=${taps} score=${score}`);
check("reveal ticker appeared after a burst", toastSeen, "(see screenshot 03)");
check(
  "no large reveal card/sheet exists in gameplay DOM",
  (await page.locator("#screen-reveal").count()) === 0 &&
    (await page.locator("#reveal-toast").count()) === 0,
);
check(
  "ticker never intercepts input (pointer-events none)",
  await page.evaluate(() => {
    const el = document.getElementById("reveal-ticker");
    return !!el && getComputedStyle(el).pointerEvents === "none";
  }),
);

// --- pause / resume (defocus buttons first)
await page.mouse.click(20, 430); // empty canvas corner — no-op tap
await page.waitForTimeout(300);
await page.keyboard.press(" ");
await page.waitForTimeout(500);
await page.screenshot({ path: join(OUT, "04-paused.png") });
check("pause overlay shown (Space)", await page.locator("#screen-pause").isVisible());
await page.locator("#btn-resume").click();
await page.waitForTimeout(400);
check("resumed", await page.locator("#screen-pause").isHidden());

// --- ticker text content after a fresh burst (ballistic: a few aimed taps may miss)
let tickerVisibleNow = false;
for (let attempt = 0; attempt < 8 && !tickerVisibleNow; attempt++) {
  const pos2 = await balloonPos();
  if (pos2?.length) await page.mouse.click(pos2[0].x, pos2[0].y);
  await page.waitForTimeout(1000);
  tickerVisibleNow = await page
    .locator("#reveal-ticker.visible")
    .isVisible()
    .catch(() => false);
}
const tickerText = await page
  .locator("#reveal-ticker.visible")
  .textContent()
  .catch(() => "");
check(
  "ticker shows compact reveal text (no card, ~2 lines)",
  !!tickerText && tickerText.length > 10 && tickerText.length < 240,
  (tickerText ?? "").slice(0, 120),
);
await page.screenshot({ path: join(OUT, "05-ticker.png") });

// --- debug overlay (` key): cone-spawn instrumentation
await page.keyboard.press("`");
await page.waitForTimeout(700);
const dbgVisible = await page.locator("#debug-overlay").isVisible().catch(() => false);
const dbg = await page.evaluate(() => {
  const scene = window.__mppGame?.scene?.getScene("Game");
  return scene?.getDebugStats ? scene.getDebugStats() : null;
});
check(
  "debug overlay shows cone instrumentation",
  dbgVisible && !!dbg && dbg.spawned > 0 && dbg.inCone / Math.max(1, dbg.spawned) > 0.8,
  dbg ? `spawned=${dbg.spawned} inCone=${dbg.inCone} invalid=${dbg.invalidSpawns} avgZone=${dbg.avgZoneMs}ms` : "no stats",
);
await page.screenshot({ path: join(OUT, "05b-debug.png") });
await page.keyboard.press("`");
await page.waitForTimeout(300);
check("debug overlay hides again", await page.locator("#debug-overlay").isHidden());

// --- repeated-shooting stress (QA §16): rapid taps, then stat integrity
{
  const stressStart = Date.now();
  let stressTaps = 0;
  while (Date.now() - stressStart < 18000) {
    const positions = await balloonPos();
    if (positions?.length) {
      const p = positions[stressTaps % positions.length];
      await page.mouse.click(p.x, p.y);
      stressTaps++;
    }
    await page.waitForTimeout(280);
  }
  await page.waitForTimeout(2600); // let in-flight arrows settle
  const stats = await page.evaluate(() => {
    const scene = window.__mppGame?.scene?.getScene("Game");
    const s = scene?.score?.stats;
    return s ? { ...s } : null;
  });
  await page.screenshot({ path: join(OUT, "03b-stress.png") });
  const sane =
    stats &&
    stats.hits + stats.misses === stats.shotsFired &&
    stats.score >= stats.hits * 10 &&
    stats.hits > 0;
  check("stress: rapid-fire stat integrity (hits+misses=shots)", !!sane,
    stats ? `shots=${stats.shotsFired} hits=${stats.hits} misses=${stats.misses} escaped=${stats.escaped} score=${stats.score}` : "no stats");
}

// --- rig test mode
const rig = await browser.newPage({ viewport: { width: 1100, height: 700 } });
rig.on("pageerror", (e) => errors.push(`rigtest: ${e}`));
await rig.goto(`${BASE}/?rigtest=1`, { waitUntil: "networkidle" });
await waitLoaded(rig).catch(() => {});
await rig.waitForTimeout(600);
await rig.mouse.move(800, 250);
await rig.waitForTimeout(600);
await rig.mouse.click(800, 250);
await rig.waitForTimeout(1200);
await rig.screenshot({ path: join(OUT, "06-rigtest.png") });
check("rig test hint visible", await rig.locator("#rigtest-hint").isVisible());
await rig.close();

// --- mobile portrait + fast-forward to game over via scene API
const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
mobile.on("pageerror", (e) => errors.push(`mobile: ${e}`));
await mobile.goto(BASE, { waitUntil: "networkidle" });
await waitLoaded(mobile).catch(() => {});
await mobile.waitForTimeout(600);
await mobile.screenshot({ path: join(OUT, "07-home-mobile.png") });
if (await mobile.locator("#btn-howto-close").isVisible().catch(() => false)) {
  await mobile.locator("#btn-howto-close").tap();
  await mobile.waitForTimeout(400);
  await mobile.screenshot({ path: join(OUT, "07b-home-mobile-open.png") });
}
await mobile.locator("#btn-start").tap();
await mobile.waitForTimeout(3800);
// Fast-forward the authoritative clock to near the end, then let it finish.
await mobile.evaluate(() => {
  const scene = window.__mppGame?.scene?.getScene("Game");
  if (scene) scene.elapsedMs = 58500;
});
await mobile.waitForTimeout(2200);
await mobile.screenshot({ path: join(OUT, "08-gameover-mobile.png") });
const gameOverVisible = await mobile.locator("#screen-gameover").isVisible().catch(() => false);
check("game over screen after timer ends", gameOverVisible);
const finalScore = await mobile.locator("#results-score").textContent().catch(() => "?");
console.log(`  final score shown: ${finalScore}`);
if (gameOverVisible) {
  await mobile.locator("#btn-again").tap();
  await mobile.waitForTimeout(3800);
  check("play again restarts into PLAYING", await mobile.locator("#hud").isVisible());
}
await mobile.screenshot({ path: join(OUT, "09-replay-mobile.png") });
await mobile.close();

check("no uncaught page errors in any flow", errors.length === 0, errors.join(" | ").slice(0, 400));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${OUT}`);
process.exit(failed.length ? 1 : 0);
