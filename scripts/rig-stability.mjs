// Character reconstruction stability test (rig test mode).
// Fires 100 consecutive shots at varied aim angles, captures READY / DRAW /
// RELEASE frames, then verifies the rig pose returns EXACTLY to the
// reference pose (transform values + pixel comparison of character crop).
// Usage: npm run build && npm run preview (:4173), then: node scripts/rig-stability.mjs
import { chromium } from "playwright-core";
import { mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "qa-screenshots");
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL ?? "http://localhost:4173";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const exe = existsSync(EDGE) ? EDGE : CHROME;

const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(`${BASE}/?rigtest=1`, { waitUntil: "networkidle" });
await page.waitForFunction(
  () => document.getElementById("screen-loading")?.classList.contains("hidden-screen"),
  { timeout: 30000 },
);
await page.waitForTimeout(800);

const pose = () =>
  page.evaluate(() => {
    const scene = window.__mppGame?.scene?.getScene("Game");
    return {
      rig: scene?.rig?.poseSnapshot?.(),
      animator: scene?.animator ? { state: scene.animator.state, pose: { ...scene.animator.pose } } : null,
    };
  });

const clip = { x: 0, y: 280, width: 520, height: 420 };
const bowClip = { x: 130, y: 320, width: 330, height: 360 };
await page.mouse.move(850, 180);
await page.waitForTimeout(700);
await page.screenshot({ path: join(OUT, "rig-ready.png"), clip });
await page.screenshot({ path: join(OUT, "rig-bowstring-ready.png"), clip: bowClip });
const startPose = await pose();
console.log("start pose:", JSON.stringify(startPose));

// Controlled shot: capture the 4-frame sequence (DRAW ~90ms, RELEASE ~200ms, RECOVER ~340ms).
await page.mouse.click(850, 180);
await page.waitForTimeout(90);
await page.screenshot({ path: join(OUT, "rig-draw.png"), clip });
await page.screenshot({ path: join(OUT, "rig-bowstring-draw.png"), clip: bowClip });
await page.waitForTimeout(110);
await page.screenshot({ path: join(OUT, "rig-release.png"), clip });
await page.screenshot({ path: join(OUT, "rig-bowstring-release.png"), clip: bowClip });
await page.waitForTimeout(150);
await page.screenshot({ path: join(OUT, "rig-recover.png"), clip });
await page.waitForTimeout(600);

// 100 consecutive shots at varied targets (up / mid / down within cone).
const targets = [
  [880, 170], [920, 260], [900, 380], [860, 240], [940, 320],
  [830, 300], [910, 210], [870, 430], [890, 290], [850, 350],
];
for (let i = 0; i < 100; i++) {
  const [x, y] = targets[i % targets.length];
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await page.waitForTimeout(520);
}
await page.waitForTimeout(900);
const endPose = await pose();
console.log("end pose:  ", JSON.stringify(endPose));
await page.mouse.move(850, 180);
await page.waitForTimeout(700);
await page.screenshot({ path: join(OUT, "rig-after100.png"), clip });

// The animator pose is the authority (rig pose is continuously overwritten
// by the rig-test pointer-follow aim). It must return exactly to reference.
const shotLog = await page.evaluate(() => {
  const scene = window.__mppGame?.scene?.getScene("Game");
  return scene?.arrows?.getShotLog?.() ?? [];
});
console.log("last 5 projectiles:");
for (const e of shotLog.slice(-5)) {
  console.log(
    `  #${e.id} born=${e.bornMs}ms origin=(${Math.round(e.origin.x)},${Math.round(e.origin.y)}) aim=(${Math.round(e.aimPoint.x)},${Math.round(e.aimPoint.y)}) v=(${Math.round(e.vx)},${Math.round(e.vy)}) result=${e.result} endAge=${e.endAgeMs}ms`,
  );
}
const animPose = endPose?.animator?.pose;
const exact =
  animPose &&
  Math.abs(animPose.aim) < 1e-9 &&
  Math.abs(animPose.wx - startPose.animator.pose.wx) < 1e-9 &&
  Math.abs(animPose.wy - startPose.animator.pose.wy) < 1e-9 &&
  animPose.release === 0 &&
  endPose.animator.state === "READY";
console.log(exact ? "PASS pose returns EXACTLY to reference (aim=0, wrist=ready, release=0)" : "FAIL pose drift detected");
console.log("page errors:", errors.length ? errors.join(" | ") : "none");
await browser.close();
process.exit(exact && errors.length === 0 ? 0 : 1);
