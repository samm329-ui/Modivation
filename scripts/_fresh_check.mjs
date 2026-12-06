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
await page.mouse.move(880, 330);
await page.waitForTimeout(900);
await page.screenshot({ path: "qa-screenshots/fresh-ready.png" });
await page.mouse.click(880, 330);
await page.waitForTimeout(120);
await page.screenshot({ path: "qa-screenshots/fresh-draw.png" });
await page.waitForTimeout(500);
console.log("done");
await browser.close();
