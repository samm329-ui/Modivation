import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const exe = existsSync(EDGE) ? EDGE : CHROME;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
await page.goto("http://localhost:4173/?rigtest=1", { waitUntil: "networkidle" });
await page.waitForFunction(
  () => document.getElementById("screen-loading")?.classList.contains("hidden-screen"),
  { timeout: 30000 },
);
await page.mouse.move(880, 330);
await page.waitForTimeout(900);
await page.screenshot({ path: "qa-screenshots/verify-ready.png" });
const info = await page.evaluate(() => {
  const scene = window.__mppGame?.scene?.getScene("Game");
  const rig = scene.rig;
  const grip = rig.getBowGripWorld();
  return {
    gripWorld: { x: grip.x, y: grip.y },
    pose: rig.poseSnapshot(),
    scale: rig.scaleFactor,
    root: { x: rig.root.x, y: rig.root.y },
    bowGroupWorld: (() => {
      const m = rig.bowGroup.getWorldTransformMatrix();
      return { a: m.a, b: m.b, c: m.c, d: m.d, tx: m.tx, ty: m.ty };
    })(),
  };
});
console.log(JSON.stringify(info, null, 1));
// Mid-draw capture
await page.mouse.click(880, 330);
await page.waitForTimeout(110);
await page.screenshot({ path: "qa-screenshots/verify-draw.png" });
await page.waitForTimeout(600);
await browser.close();
console.log("done");
