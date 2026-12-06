// Rig-test capture tool: aim extremes + DRAW/RELEASE frames (character crop).
// Usage: npm run build && npm run preview (:4173), then: node scripts/aim-check.mjs
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const exe = existsSync(EDGE) ? EDGE : CHROME;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
page.on("pageerror", (e) => console.log("PAGEERROR", String(e)));
await page.goto("http://localhost:4173/?rigtest=1", { waitUntil: "networkidle" });
await page.waitForFunction(
  () => document.getElementById("screen-loading")?.classList.contains("hidden-screen"),
  { timeout: 30000 },
);
const clip = { x: 0, y: 300, width: 480, height: 400 };
const shot = async (name) => {
  await page.screenshot({ path: `qa-screenshots/${name}.png`, clip });
  console.log("saved", name);
};
await page.mouse.move(1020, 110);
await page.waitForTimeout(800);
await shot("aim_up");
await page.mouse.click(1020, 110);
await page.waitForTimeout(90);
await shot("aim_up_draw");
await page.waitForTimeout(120);
await shot("aim_up_release");
await page.waitForTimeout(500);
await page.mouse.move(1020, 640);
await page.waitForTimeout(800);
await shot("aim_down");
await page.mouse.click(1020, 640);
await page.waitForTimeout(200);
await shot("aim_down_release");
await page.waitForTimeout(600);
await page.mouse.move(880, 330);
await page.waitForTimeout(800);
await shot("aim_mid");
await browser.close();
console.log("done");
