import Phaser from "phaser";
import type { PoliticalCard } from "../../data/political-content";
import type { SeededRandom } from "../systems/SeededRandom";
import type { DifficultyConfig } from "../config/GameConfig";
import {
  CONE_MAX,
  CONE_MIN,
  validateSpawn,
  type ConeBounds,
} from "../systems/ConeGeometry";

export interface Balloon {
  id: number;
  image: Phaser.GameObjects.Image;
  promise: PoliticalCard;
  x: number; // logic position
  y: number;
  vx: number;
  vy: number;
  /** World velocity estimate (for projectile CCD vs moving targets). */
  velX: number;
  velY: number;
  phase: number;
  ageMs: number;
  bornAtMs: number;
  inConeAtSpawn: boolean;
  radius: number;
  baseScaleX: number;
  baseScaleY: number;
  destroyed: boolean;
}

export interface BalloonCallbacks {
  onEscape: (balloon: Balloon) => void;
}

export interface SpawnDebug {
  spawned: number;
  inCone: number;
  invalidAttempts: number;
}

let nextId = 1;

/**
 * Lane-based balloon spawning and smooth bounded flight (correction pass).
 *
 * Balloons enter from the bottom (varied lanes/heights) or the right edge,
 * with randomized velocities, and steer gently to remain inside the ±40°
 * shooting cone for a guaranteed reaction window. Minimum separation and
 * minimum distance from the bow are enforced at spawn. Movement is
 * delta-time based; visual bob/sway never feeds back into logic positions.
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
  liveTargets(): Balloon[] {
    return this.balloons;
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
    const bounds: ConeBounds = { width: viewWidth, height: viewHeight, hudBottom: hudBottom + 55 };
    const laneMinX = origin.x + 170;
    const laneMaxX = Math.max(laneMinX + 60, viewWidth - 46);
    const lanes = 5;
    const laneW = (laneMaxX - laneMinX) / lanes;
    const minDist = Phaser.Math.Clamp(viewWidth * 0.26, 110, 200);

    let chosen: { x: number; y: number; vx: number; vy: number } | null = null;
    for (let attempt = 0; attempt < 14 && !chosen; attempt++) {
      const lane = this.rng.int(0, lanes - 1);
      const laneCx = laneMinX + laneW * (lane + 0.5);
      const fromRight = this.rng.next() < 0.32;
      let x: number;
      let y: number;
      let vx: number;
      const vy = -(speedPxPerSec * this.rng.range(0.82, 1.22));
      if (fromRight) {
        x = viewWidth + 40;
        y = this.rng.range(hudBottom + 90, Math.max(hudBottom + 120, viewHeight * 0.78));
        vx = -this.rng.range(34, 86);
      } else {
        x = laneCx + this.rng.range(-laneW * 0.32, laneW * 0.32);
        y = viewHeight + this.rng.range(36, 90);
        vx = this.rng.range(-48, 72);
      }
      const problems = validateSpawn(origin.x, origin.y, x, y, bounds, Math.min(minDist, 130));
      const distFromBow = Math.hypot(x - origin.x, y - origin.y);
      const clearOfOthers = this.balloons.every(
        (b) => Math.hypot(b.x - x, b.y - y) > 105,
      );
      // Entry points just outside the right/bottom edges are valid by design;
      // validate those coordinates against the cone/distance rules only.
      const angleOk = Math.atan2(y - origin.y, x - origin.x) >= CONE_MIN - 0.06 && Math.atan2(y - origin.y, x - origin.x) <= CONE_MAX + 0.06;
      if (angleOk && distFromBow >= minDist && clearOfOthers && (fromRight || problems.length <= 1)) {
        chosen = { x, y, vx, vy };
      }
    }
    if (!chosen) {
      this.debug.invalidAttempts += 1;
      // Fallback: mid-field right side, still cone-valid.
      const fx = Math.min(viewWidth - 70, origin.x + Math.max(190, viewWidth * 0.3));
      chosen = {
        x: fx,
        y: Math.min(viewHeight - 90, hudBottom + 150),
        vx: this.rng.range(-30, 40),
        vy: -(speedPxPerSec * 0.9),
      };
    }

    const displayH = Phaser.Math.Clamp(viewHeight * 0.155, 76, 158) * config.balloonScale;
    const displayW = displayH * (448 / 800);
    const img = this.scene.add
      .image(chosen.x, chosen.y, this.textureKey)
      .setDisplaySize(displayW, displayH)
      .setDepth(25)
      .setRotation(this.rng.range(-0.06, 0.06))
      .setAlpha(0);
    this.scene.tweens.add({ targets: img, alpha: 1, duration: 180, ease: "Quad.easeOut" });

    const balloon: Balloon = {
      id: nextId++,
      image: img,
      promise,
      x: chosen.x,
      y: chosen.y,
      vx: chosen.vx,
      vy: chosen.vy,
      velX: chosen.vx,
      velY: chosen.vy,
      phase: this.rng.range(0, Math.PI * 2),
      ageMs: 0,
      bornAtMs: nowMs,
      // Cone membership at spawn (edge entries are within the cone by
      // construction; viewport containment is checked separately at spawn).
      inConeAtSpawn: (() => {
        const a = Math.atan2(chosen.y - origin.y, chosen.x - origin.x);
        const d = Math.hypot(chosen.x - origin.x, chosen.y - origin.y);
        return a >= CONE_MIN - 0.06 && a <= CONE_MAX + 0.06 && d >= 100;
      })(),
      radius: (175 / 448) * displayW,
      baseScaleX: img.scaleX,
      baseScaleY: img.scaleY,
      destroyed: false,
    };
    this.debug.spawned += 1;
    if (balloon.inConeAtSpawn) this.debug.inCone += 1;
    this.balloons.push(balloon);
    return balloon;
  }

  /** Idempotent destruction gate: first caller wins, scored exactly once. */
  beginDestroy(balloon: Balloon): boolean {
    if (balloon.destroyed) return false;
    balloon.destroyed = true;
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
      const prevX = b.x;
      const prevY = b.y;
      b.ageMs += deltaMs;

      // Gentle cone steering: keep the flight path inside ±40° of forward.
      const angle = Math.atan2(b.y - origin.y, b.x - origin.x);
      if (angle < CONE_MIN + 0.05) b.vx += 210 * dt;
      else if (angle > CONE_MAX - 0.05) {
        b.vx += 60 * dt;
        b.vy -= 130 * dt;
      }
      b.vx = Phaser.Math.Clamp(b.vx, -175, 185);
      b.vy = Phaser.Math.Clamp(b.vy, -340, -32);

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.velX = dt > 0 ? (b.x - prevX) / dt : b.vx;
      b.velY = dt > 0 ? (b.y - prevY) / dt : b.vy;

      const bobX = Math.sin(b.ageMs * 0.0016 + b.phase) * 9;
      const bobY = Math.cos(b.ageMs * 0.0013 + b.phase) * 6;
      b.image.setPosition(b.x + bobX, b.y + bobY);
      b.image.setRotation(Math.sin(b.ageMs * 0.0009 + b.phase) * 0.09);

      if (
        b.y < hudBottom + 30 ||
        b.x > viewWidth + 70 ||
        b.x < origin.x + 60 ||
        b.y > viewHeight + 100 ||
        b.ageMs > 12000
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
