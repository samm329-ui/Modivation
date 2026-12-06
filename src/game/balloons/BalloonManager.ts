import Phaser from "phaser";
import type { PoliticalCard } from "../../data/political-content";
import type { SeededRandom } from "../systems/SeededRandom";
import type { DifficultyConfig } from "../config/GameConfig";
import {
  CONE_END_ANGLE,
  exitDistance,
  pointAt,
  validateSpawn,
  type ConeBounds,
} from "../systems/ConeGeometry";

export interface Balloon {
  id: number;
  image: Phaser.GameObjects.Image;
  promise: PoliticalCard;
  targeted: boolean;
  destroyed: boolean;
  x: number;
  y: number;
  /** Cone-parametric path: position = origin + dist * (cos θ, sin θ). */
  theta: number;
  dist: number;
  thetaVel: number; // rad/s (negative = rising through the cone)
  distVel: number; // px/s outward
  phase: number;
  ageMs: number;
  bornAtMs: number;
  inConeAtSpawn: boolean;
  /** World-space hit radius around the balloon body centre. */
  radius: number;
  baseScaleX: number;
  baseScaleY: number;
}

export interface BalloonCallbacks {
  onTap: (balloon: Balloon) => void;
  onEscape: (balloon: Balloon) => void;
}

export interface SpawnDebug {
  spawned: number;
  inCone: number;
  invalidAttempts: number;
}

let nextId = 1;

/**
 * Owns balloon spawning, cone-constrained movement, lifetime and targeting.
 *
 * Correction-pass movement model: every balloon lives inside the ±40°
 * shooting cone from the bow release point. It spawns mid-cone below the HUD
 * and travels on an arc (θ decreasing toward the cone top while distance
 * grows), guaranteeing several seconds inside the reachable zone before it
 * exits right/bottom or crosses the cone's upper boundary (= escape).
 */
export class BalloonManager {
  private balloons: Balloon[] = [];
  private dying: Balloon[] = [];
  private readonly textureKey: string;
  readonly debug: SpawnDebug = { spawned: 0, inCone: 0, invalidAttempts: 0 };

  constructor(
    private scene: Phaser.Scene,
    private rng: SeededRandom,
    private content: { next: () => PoliticalCard | null },
    private callbacks: BalloonCallbacks,
  ) {
    this.textureKey = scene.textures.exists("modi-balloon") ? "modi-balloon" : "modi-balloon-fallback";
  }

  get activeCount(): number {
    return this.balloons.length;
  }
  get all(): readonly Balloon[] {
    return [...this.balloons, ...this.dying];
  }
  liveById(id: number): Balloon | null {
    return this.balloons.find((b) => b.id === id) ?? null;
  }

  spawn(opts: {
    viewWidth: number;
    viewHeight: number;
    origin: { x: number; y: number };
    hudBottom: number;
    config: DifficultyConfig;
    speedPxPerSec: number;
    nowMs: number;
  }): Balloon | null {
    const { viewWidth, viewHeight, origin, hudBottom, config, speedPxPerSec, nowMs } = opts;
    if (this.balloons.length >= config.maxActiveBalloons) return null;
    const promise = this.content.next();
    if (!promise) return null;
    // Centre bound includes the balloon body's half-height so the visible
    // body (not just its centre) never slides under the HUD.
    const bounds: ConeBounds = { width: viewWidth, height: viewHeight, hudBottom: hudBottom + 55 };

    // Choose a fair cone spawn: below HUD, far enough from the bow, with a
    // guaranteed transit window. Tries are bounded; failures are counted.
    // Min distance scales with the viewport: on a narrow portrait phone the
    // cone exits the right edge quickly, so the minimum must shrink with it.
    const minDist = Phaser.Math.Clamp(viewWidth * 0.3, 95, 170);
    let theta = 0.15;
    let dist = minDist;
    let chosen = false;
    for (let attempt = 0; attempt < 12 && !chosen; attempt++) {
      const candTheta = this.rng.range(-0.5, 0.55);
      const dExit = exitDistance(origin.x, origin.y, candTheta, bounds);
      if (!Number.isFinite(dExit) || dExit < minDist + 55) continue;
      let candDist = Math.max(minDist, dExit * this.rng.range(0.45, 0.6));
      if (candDist > dExit - 30) candDist = Math.max(minDist, dExit - 35);
      const p = pointAt(origin.x, origin.y, candTheta, candDist);
      if (p.y < hudBottom + 60) {
        if (candTheta < -0.05) continue;
        candDist = Math.max(minDist, candDist * 0.7);
      }
      const cp = pointAt(origin.x, origin.y, candTheta, candDist);
      const problems = validateSpawn(origin.x, origin.y, cp.x, cp.y, bounds, minDist - 15);
      // Keep spawns separated so targets never stack on top of each other.
      const clearOfOthers = this.balloons.every(
        (b) => Math.hypot(b.x - cp.x, b.y - cp.y) > 100,
      );
      if (problems.length === 0 && clearOfOthers) {
        theta = candTheta;
        dist = candDist;
        chosen = true;
      }
    }
    if (!chosen) {
      this.debug.invalidAttempts += 1;
      theta = 0.15;
      // Last-resort point clamped into the viewport; counted, never silent.
      dist = Math.min(minDist, Math.max(70, exitDistance(origin.x, origin.y, theta, bounds) * 0.55));
    }

    const pos = pointAt(origin.x, origin.y, theta, dist);
    const dExit = exitDistance(origin.x, origin.y, theta, bounds);
    const transitSec = Phaser.Math.Clamp(500 / Math.max(40, speedPxPerSec), 3.0, 6.0) * this.rng.range(0.9, 1.12);
    const thetaVel = (CONE_END_ANGLE - theta) / transitSec;
    const distVel = Math.max(8, (dExit + 24 - dist) / (transitSec * this.rng.range(1.0, 1.3)));

    const displayH = Phaser.Math.Clamp(viewHeight * 0.2, 100, 200) * config.balloonScale;
    const displayW = displayH * (448 / 800);
    const img = this.scene.add
      .image(pos.x, pos.y, this.textureKey)
      .setDisplaySize(displayW, displayH)
      .setDepth(25)
      .setRotation(this.rng.range(-0.06, 0.06))
      .setAlpha(0);

    img.setInteractive(
      new Phaser.Geom.Circle(224, 295, 175),
      Phaser.Geom.Circle.Contains,
    );

    const balloon: Balloon = {
      id: nextId++,
      image: img,
      promise,
      targeted: false,
      destroyed: false,
      x: pos.x,
      y: pos.y,
      theta,
      dist,
      thetaVel,
      distVel,
      phase: this.rng.range(0, Math.PI * 2),
      ageMs: 0,
      bornAtMs: nowMs,
      inConeAtSpawn: validateSpawn(origin.x, origin.y, pos.x, pos.y, bounds, minDist - 15).length === 0,
      radius: (175 / 448) * displayW,
      baseScaleX: img.scaleX,
      baseScaleY: img.scaleY,
    };
    this.debug.spawned += 1;
    if (balloon.inConeAtSpawn) this.debug.inCone += 1;

    // Short fade/scale-in so spawns never pop harshly at the cone edge.
    this.scene.tweens.add({
      targets: img,
      alpha: 1,
      duration: 180,
      ease: "Quad.easeOut",
    });

    img.on("pointerdown", () => {
      if (!balloon.destroyed) this.callbacks.onTap(balloon);
    });
    img.on("pointerover", () => {
      if (!balloon.destroyed && !balloon.targeted) {
        img.setScale(balloon.baseScaleX * 1.06, balloon.baseScaleY * 1.06);
      }
    });
    img.on("pointerout", () => {
      if (!balloon.targeted && !balloon.destroyed) {
        img.setScale(balloon.baseScaleX, balloon.baseScaleY);
      }
    });

    this.balloons.push(balloon);
    return balloon;
  }

  markTargeted(balloon: Balloon): void {
    if (balloon.destroyed || balloon.targeted) return;
    balloon.targeted = true;
    balloon.image.setTint(0xffe9b0);
    balloon.image.disableInteractive();
  }

  /** Idempotent destruction gate: first caller wins, scored exactly once. */
  beginDestroy(balloon: Balloon): boolean {
    if (balloon.destroyed) return false;
    balloon.destroyed = true;
    balloon.image.disableInteractive();
    this.scene.tweens.killTweensOf(balloon.image);
    this.balloons = this.balloons.filter((b) => b !== balloon);
    this.dying.push(balloon);
    return true;
  }

  finishDestroy(balloon: Balloon): void {
    this.dying = this.dying.filter((b) => b !== balloon);
    if (balloon.image.active) balloon.image.destroy();
  }

  update(
    deltaMs: number,
    origin: { x: number; y: number },
    viewWidth: number,
    viewHeight: number,
    hudBottom: number,
  ): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const escaped: Balloon[] = [];
    for (const b of this.balloons) {
      b.ageMs += deltaMs;
      b.theta += b.thetaVel * dt;
      b.dist += b.distVel * dt;
      const p = pointAt(origin.x, origin.y, b.theta, b.dist);
      // Gentle perpendicular bob (visual only; logic centre uses p).
      const bob = Math.sin(b.ageMs * 0.0018 + b.phase) * 5;
      const px = -Math.sin(b.theta);
      const py = Math.cos(b.theta);
      b.x = p.x + px * bob;
      b.y = p.y + py * bob;
      b.image.setPosition(b.x, b.y);
      b.image.setRotation(Math.sin(b.ageMs * 0.0009 + b.phase) * 0.09 + b.theta * 0.12);
      if (b.targeted) {
        const pulse = 1.05 + Math.sin(b.ageMs * 0.012) * 0.04;
        b.image.setScale(b.baseScaleX * pulse, b.baseScaleY * pulse);
      }
      const dExit = exitDistance(origin.x, origin.y, b.theta, {
        width: viewWidth, height: viewHeight, hudBottom: hudBottom + 55,
      });
      if (
        b.theta <= CONE_END_ANGLE - 0.02 ||
        b.dist >= dExit + 30 ||
        b.x > viewWidth + 70 ||
        b.y > viewHeight + 80 ||
        b.y < hudBottom + 25
      ) {
        escaped.push(b);
      }
    }
    for (const b of escaped) {
      this.remove(b);
      this.callbacks.onEscape(b);
    }
  }

  private remove(balloon: Balloon): void {
    this.balloons = this.balloons.filter((b) => b !== balloon);
    this.scene.tweens.killTweensOf(balloon.image);
    if (balloon.image.active) balloon.image.destroy();
  }

  clearAll(): void {
    for (const b of this.all) {
      this.scene.tweens.killTweensOf(b.image);
      if (b.image.active) b.image.destroy();
    }
    this.balloons = [];
    this.dying = [];
  }

  resetDebug(): void {
    this.debug.spawned = 0;
    this.debug.inCone = 0;
    this.debug.invalidAttempts = 0;
  }

  bodyCenter(b: Balloon): { x: number; y: number } {
    return { x: b.image.x, y: b.image.y - b.image.displayHeight * 0.14 };
  }

  destroy(): void {
    this.clearAll();
  }
}
