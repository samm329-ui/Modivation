// TEMPORARY mobile-composition visual regression capture (deleted after use).
// Usage: npm run build, then node scripts/_mobile_capture.mjs before|after
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const MODE = process.argv[2] ?? "before";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "qa-screenshots", `mobile-${MODE}`);
mkdirSync(OUT, { recursive: true });
const BASE = "http://localhost:4173";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Chrome\\Application\\chrome.exe";
const exe = existsSync(EDGE) ? EDGE : CHROME;

const VIEWPORTS = [
  { w: 320, h: 568 }, { w: 360, h: 640 }, { w: 375, h: 667 },
  { w: 390, h: 844 }, { w: 412, h: 915 }, { w: 430, h: 932 },
  { w: 768, h: 1024 }, { w: 1366, h: 768 }, { w: 1920, h: 1080 },
  { w: 568, h: 320 }, { w: 844, h: 390 }, { w: 932, h: 430 }, // landscape phones
];

const viteBin = join(ROOT, "node_modules", "vite", "bin", "vite.js");
const server = spawn(process.execPath, [viteBin, "preview", "--port", "4173", "--strictPort"], {
  cwd: ROOT, stdio: "ignore",
});
const stopServer = () => { try { spawn("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" }); } catch {} };
process.on("exit", stopServer);
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE); if (r.ok) return; } catch {}
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error("preview server did not start");
}
await waitForServer();

const browser = await chromium.launch({ executablePath: exe, headless: true });
const metrics = [];

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: vp.w < 600 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(
    () => document.getElementById("screen-loading")?.classList.contains("hidden-screen"),
    { timeout: 30000 },
  );
  await page.waitForTimeout(500);
  if (await page.locator("#btn-howto-close").isVisible().catch(() => false)) {
    await page.locator("#btn-howto-close").click();
    await page.waitForTimeout(300);
  }
  await page.locator("#btn-start").scrollIntoViewIfNeeded();
  await page.locator("#btn-start").click();
  await page.waitForTimeout(3800);

  const balloonPos = () =>
    page.evaluate(() => {
      const scene = window.__mppGame?.scene?.getScene("Game");
      const bm = scene?.balloons;
      if (!bm) return [];
      return (bm.all ?? []).filter((b) => !b.destroyed).map((b) => ({
        x: b.image.x + (b.velX ?? 0) * 0.4,
        y: b.image.y - b.image.displayHeight * 0.14 + (b.velY ?? 0) * 0.4,
      }));
    });

  // Play ~9s: fire with lead every ~900ms so score/ticker/balloons are live.
  const playDeadline = Date.now() + 9000;
  while (Date.now() < playDeadline) {
    const pos = await balloonPos();
    if (pos.length) await page.mouse.click(pos[0].x, pos[0].y);
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(500);

  const out = join(OUT, `${vp.w}x${vp.h}.png`);
  await page.screenshot({ path: out });

  const m = await page.evaluate(() => {
    const scene = window.__mppGame?.scene?.getScene("Game");
    const rig = scene?.rig;
    const hud = document.getElementById("hud")?.getBoundingClientRect();
    const topbar = document.getElementById("topbar")?.getBoundingClientRect();
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.height ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) } : null;
    };
    const d2w = (x, y) => rig.designToWorld({ x, y });
    const feet = d2w(550, 1195);
    const head = d2w(550, 160);
    const bowTop = d2w(823, 78);
    const bowRight = d2w(1069, 444);
    const figLeft = d2w(113, 1197);
    const grip = rig.getBowGripWorld();
    const balloons = (scene?.balloons?.all ?? []).filter((b) => !b.destroyed).map((b) => ({
      x: Math.round(b.x), y: Math.round(b.y),
      w: Math.round(b.image.displayWidth), h: Math.round(b.image.displayHeight),
      behind: b.x < grip.x,
      elevDeg: Math.round((Math.atan2(grip.y - b.y, b.x - grip.x) * 180) / Math.PI),
    }));
    return {
      scaleFactor: +rig.scaleFactor.toFixed(4),
      root: { x: Math.round(rig.root.x), y: Math.round(rig.root.y) },
      figLeftX: Math.round(figLeft.x),
      figRightX: Math.round(bowRight.x),
      headTopY: Math.round(head.y),
      bowTopY: Math.round(bowTop.y),
      feetY: Math.round(feet.y),
      figHeightPx: Math.round(feet.y - head.y),
      grip: { x: Math.round(grip.x), y: Math.round(grip.y) },
      hudBottom: hud ? Math.round(hud.bottom) : null,
      hudTop: hud ? Math.round(hud.top) : null,
      hudParts: {
        main: rect(".hud-main"),
        row2: rect(".hud-row2"),
        accuracy: rect("#hud-accuracy"),
        ticker: rect("#reveal-ticker"),
      },
      spawnDebug: scene?.balloons?.debug
        ? { ...scene.balloons.debug, entryYs: [...scene.balloons.debug.entryYs] }
        : null,
      topbarH: topbar ? Math.round(topbar.height) : null,
      docScrollW: document.documentElement.scrollWidth,
      balloons,
    };
  });
  const rec = { viewport: `${vp.w}x${vp.h}`, errors, ...m };
  metrics.push(rec);
  console.log(
    `${vp.w}x${vp.h}: figH=${m.figHeightPx}px (${((m.figHeightPx / vp.h) * 100).toFixed(1)}%H) ` +
    `left=${m.figLeftX} (${((m.figLeftX / vp.w) * 100).toFixed(1)}%W) feetY=${m.feetY} bottomMargin=${vp.h - m.feetY}px ` +
    `hudBottom=${m.hudBottom} balloons=${m.balloons.length} ` +
    `balloonW=${m.balloons[0] ? m.balloons[0].w : "-"} elevs=${m.balloons.map((b) => b.elevDeg).join(",")} ` +
    `entryYs=${m.spawnDebug ? m.spawnDebug.entryYs.join(",") : "-"} invalid=${m.spawnDebug ? m.spawnDebug.invalidAttempts : "-"}`,
  );
  await page.close();
}

writeFileSync(join(OUT, "metrics.json"), JSON.stringify(metrics, null, 2));
await browser.close();
stopServer();
console.log(`saved -> ${OUT}`);
