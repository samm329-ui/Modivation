import type { RunResult } from "../game/GameBridge";
import { DIFFICULTIES } from "../game/config/GameConfig";

/**
 * Results score card for sharing / saving: a 1200×630 PNG drawn on a canvas,
 * matching the in-game navy/gold palette. No external assets or fonts.
 */
export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

const FONT = "'Segoe UI', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif";

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const body = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.12, x, y, Math.max(rx, ry) * 1.15);
  body.addColorStop(0, "#ffb347");
  body.addColorStop(0.6, "#f97316");
  body.addColorStop(1, "#c2410c");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#9a3412";
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.12, y + ry * 0.96);
  ctx.lineTo(x + rx * 0.12, y + ry * 0.96);
  ctx.lineTo(x, y + ry * 1.08);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + ry * 1.06);
  ctx.bezierCurveTo(x - 26, y + ry * 1.35, x + 22, y + ry * 1.7, x - 8, y + ry * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.35, y - ry * 0.42, rx * 0.22, ry * 0.28, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function fmtAccuracy(acc: number): string {
  return `${acc.toFixed(1).replace(/\.0$/, "")}%`;
}

/** Draw the score card. Pure DOM canvas work so it also runs in the browser only. */
export function renderScoreCard(result: RunResult, rating: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const bg = ctx.createLinearGradient(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  bg.addColorStop(0, "#0b2a5b");
  bg.addColorStop(1, "#103a7d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const glow = ctx.createRadialGradient(1040, 300, 40, 1040, 300, 420);
  glow.addColorStop(0, "rgba(255, 210, 63, 0.16)");
  glow.addColorStop(1, "rgba(255, 210, 63, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  drawBalloon(ctx, 1005, 205, 88, 116, 0.92);
  drawBalloon(ctx, 1112, 392, 56, 74, 0.55);
  drawBalloon(ctx, 928, 430, 40, 53, 0.32);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffd23f";
  ctx.font = `italic 900 46px ${FONT}`;
  ctx.fillText("MODI PROMISE POP", 72, 100);

  ctx.fillStyle = "#bcd3ff";
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText("BURST THE BALLOONS. REVEAL THE PROMISES.", 74, 138);

  ctx.fillStyle = "#bcd3ff";
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText("TOTAL SCORE", 74, 225);

  const scoreText = result.score.toLocaleString("en-IN");
  let scoreSize = 150;
  ctx.font = `900 ${scoreSize}px ${FONT}`;
  while (ctx.measureText(scoreText).width > 620 && scoreSize > 80) {
    scoreSize -= 6;
    ctx.font = `900 ${scoreSize}px ${FONT}`;
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillText(scoreText, 70, 378);

  ctx.font = `900 22px ${FONT}`;
  const pillW = ctx.measureText(rating).width + 48;
  roundRect(ctx, 74, 400, pillW, 54, 27);
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.fillStyle = "#3a2200";
  ctx.fillText(rating, 98, 435);

  const diff = DIFFICULTIES[result.difficulty];
  const stats: Array<[string, string]> = [
    ["DIFFICULTY", `${diff.label} · ${diff.scoreMultiplier}×`],
    ["HITS", String(result.hits)],
    ["ACCURACY", fmtAccuracy(result.accuracy)],
    ["BEST COMBO", `×${result.highestCombo}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 74 + i * 232;
    ctx.fillStyle = "#bcd3ff";
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(label, x, 500);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText(value, x, 536);
  });

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(74, 566);
  ctx.lineTo(1126, 566);
  ctx.stroke();

  ctx.fillStyle = "#ffd23f";
  ctx.font = `800 23px ${FONT}`;
  ctx.fillText("modivation.vercel.app", 74, 604);

  ctx.fillStyle = "#aebfe0";
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText(
    "Unofficial political parody · not affiliated with any party or public figure",
    420,
    604,
  );

  return canvas;
}

/** PNG blob for sharing/saving; resolves null if the browser cannot encode. */
export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
}
