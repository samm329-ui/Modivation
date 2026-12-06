import Phaser from "phaser";
import type { SceneHooks } from "../GameBridge";
import { sceneHandoff } from "../hooks";

const RAHUL_ASSETS: Array<[string, string]> = [
  // Approach A unified character reconstructed from original 1313x1198 illustration.
  ["rahul-character", "assets/rahul-unified/rahul_character.png"],
  ["rahul-fingers-fg", "assets/rahul-unified/rahul_draw_fingers_fg.png"],
  ["rahul-arrow", "assets/rahul-unified/rahul_arrow.png"],
];

export const CRITICAL_TEXTURES = [
  "parliament-bg",
  ...RAHUL_ASSETS.map(([k]) => k),
];

/**
 * Procedural balloon used only if the real balloon asset fails to load:
 * the game stays playable instead of showing a broken target.
 */
function generateFallbackBalloon(scene: Phaser.Scene): void {
  if (scene.textures.exists("modi-balloon-fallback")) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // Body
  g.fillStyle(0xf97316, 1);
  g.fillEllipse(224, 300, 400, 560);
  g.fillStyle(0xea580c, 1);
  g.fillTriangle(200, 560, 248, 560, 224, 610);
  // Face
  g.fillStyle(0xffffff, 1);
  g.fillCircle(224, 290, 118);
  g.fillStyle(0xf1f5f9, 1);
  g.fillEllipse(224, 360, 190, 150); // beard
  g.lineStyle(5, 0x334155, 1);
  g.strokeCircle(180, 265, 26);
  g.strokeCircle(268, 265, 26);
  g.fillStyle(0x1e293b, 1);
  g.fillCircle(180, 265, 7);
  g.fillCircle(268, 265, 7);
  // String
  g.lineStyle(5, 0x92400e, 1);
  g.beginPath();
  g.moveTo(224, 610);
  g.lineTo(210, 680);
  g.lineTo(250, 740);
  g.lineTo(230, 795);
  g.strokePath();
  g.generateTexture("modi-balloon-fallback", 448, 800);
  g.destroy();
}

/** Soft radial disc used as joint cover at rig pivots (seam wedge hiding). */
function generateJointTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists("fx-joint")) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const steps = 16;
  for (let i = steps; i >= 1; i--) {
    const r = (64 * i) / steps;
    const a = 0.12 + 0.88 * Math.pow(1 - i / (steps + 0.5), 1.4);
    g.fillStyle(0xffffff, Math.min(1, a));
    g.fillCircle(64, 64, r);
  }
  g.generateTexture("fx-joint", 128, 128);
  g.destroy();
}

export class BootScene extends Phaser.Scene {
  private hooks: SceneHooks | null = null;
  private failed: string[] = [];
  private forward: { rigTest?: boolean; reducedMotion?: boolean } = {};

  constructor() {
    super("Boot");
  }

  init(data: { hooks?: SceneHooks; rigTest?: boolean; reducedMotion?: boolean }): void {
    this.hooks = data.hooks ?? sceneHandoff.hooks;
    this.forward = {
      rigTest: data.rigTest ?? sceneHandoff.rigTest,
      reducedMotion: data.reducedMotion ?? sceneHandoff.reducedMotion,
    };
    this.failed = [];
  }

  preload(): void {
    generateFallbackBalloon(this);
    generateJointTexture(this);

    this.load.on("progress", (value: number) => {
      this.hooks?.onLoadProgress(Math.round(value * 100));
    });
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      this.failed.push(file.key);
    });

    this.load.image("parliament-bg", "assets/backgrounds/parliament.jpg");
    this.load.image("parliament-bg-landscape", "assets/backgrounds/parliament-landscape.jpg");
    this.load.image("modi-balloon", "assets/balloons/modi-balloon.webp");
    for (const [key, url] of RAHUL_ASSETS) this.load.image(key, url);
  }

  create(): void {
    const missing = CRITICAL_TEXTURES.filter((k) => !this.textures.exists(k));
    if (missing.length > 0) {
      this.hooks?.onLoadFailed(missing);
      return;
    }
    if (this.failed.includes("modi-balloon")) {
      this.hooks?.onLoadProgress(100);
      this.hooks?.onBalloonFallback?.();
    }
    this.hooks?.onLoadProgress(100);
    this.scene.start("Game", { hooks: this.hooks, ...this.forward });
  }
}
