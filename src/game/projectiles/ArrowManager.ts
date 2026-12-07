import Phaser from "phaser";
import { MAX_ACTIVE_ARROWS } from "../config/GameConfig";
import { segmentPointDistance } from "../systems/ArmIK";
import { computeBallisticVelocity, GRAVITY } from "../systems/Ballistic";

export { GRAVITY };

/**
 * Ballistic projectile system (correction pass).
 *
 * Arrows are true simulated projectiles: fixed 1/120 s physics steps,
 * parabolic motion under gravity (screen coords, +y down), velocity solved
 * from the release point to the player's aiming point for a bounded flight
 * time. Collision is swept-segment vs circle each substep, accounting for
 * balloon motion during the step. No homing, no target locking — the player
 * can miss.
 */
export const PHYSICS_STEP = 1 / 120;
const ARROW_RADIUS = 10;

export interface ArrowTarget {
  id: number;
  center: { x: number; y: number };
  radius: number;
  velX: number;
  velY: number;
}

export interface Arrow {
  id: number;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  ageMs: number;
  maxLifeMs: number;
  alive: boolean;
  settled: boolean;
}

export interface ArrowCallbacks {
  onHit: (arrow: Arrow, targetId: number) => void;
  onMiss: (arrow: Arrow) => void;
}

/** Lifecycle record for one projectile (debug/verification, capped ring). */
export interface ShotLogEntry {
  id: number;
  bornMs: number;
  origin: { x: number; y: number };
  aimPoint: { x: number; y: number };
  vx: number;
  vy: number;
  result: "hit" | "miss" | null;
  endAgeMs: number | null;
}

let nextArrowId = 1;

interface TrailSample {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ageMs: number;
  maxAgeMs: number;
}

export class ArrowManager {
  private active: Arrow[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private accumulator = 0;
  private shotLog: ShotLogEntry[] = [];
  private trailGfx: Phaser.GameObjects.Graphics;
  private trailSamples: TrailSample[] = [];
  private trailTickMs = 0;
  lastProjectilePos: { x: number; y: number } | null = null;
  lastShotResult: "hit" | "miss" | "none" = "none";

  getShotLog(): readonly ShotLogEntry[] {
    return this.shotLog;
  }

  clearShotLog(): void {
    this.shotLog = [];
  }

  constructor(
    private scene: Phaser.Scene,
    private getTargets: () => ArrowTarget[],
    private callbacks: ArrowCallbacks,
  ) {
    this.trailGfx = scene.add.graphics().setDepth(27);
  }

  get activeCount(): number {
    return this.active.length;
  }

  fireBallistic(
    origin: { x: number; y: number },
    targetPoint: { x: number; y: number },
    arrowLenPx?: number,
  ): Arrow | null {
    if (this.active.length >= MAX_ACTIVE_ARROWS) return null;
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const { vx, vy, flightTime } = computeBallisticVelocity(origin, targetPoint, Math.hypot(w, h));

    const img = this.pool.pop() ?? this.scene.add.image(0, 0, "rahul-arrow").setDepth(28);
    const isMobile = w <= 600;
    const len = arrowLenPx ?? (isMobile
      ? Phaser.Math.Clamp(w * 0.1, 34, 40)
      : Phaser.Math.Clamp(Math.min(w, h) * 0.16, 86, 165));
    const displayH = isMobile ? Math.max(7, (len * 75) / 706) : (len * 75) / 706;
    img.setDisplaySize(len, displayH);
    img.setPosition(origin.x, origin.y);
    img.setRotation(Math.atan2(vy, vx));
    img.setVisible(true).setActive(true).setAlpha(1).clearTint();

    const arrow: Arrow = {
      id: nextArrowId++,
      image: img,
      x: origin.x,
      y: origin.y,
      prevX: origin.x,
      prevY: origin.y,
      vx,
      vy,
      ageMs: 0,
      maxLifeMs: Math.min(1800, flightTime * 1700),
      alive: true,
      settled: false,
    };
    this.active.push(arrow);
    this.shotLog.push({
      id: arrow.id,
      bornMs: Math.round(this.scene.time.now),
      origin: { x: origin.x, y: origin.y },
      aimPoint: { x: targetPoint.x, y: targetPoint.y },
      vx,
      vy,
      result: null,
      endAgeMs: null,
    });
    if (this.shotLog.length > 80) this.shotLog.shift();
    return arrow;
  }

  update(deltaMs: number): void {
    this.accumulator += Math.min(deltaMs, 100) / 1000;
    const targets = this.getTargets();
    let steps = 0;
    while (this.accumulator >= PHYSICS_STEP && steps < 16) {
      this.stepPhysics(PHYSICS_STEP, targets);
      this.accumulator -= PHYSICS_STEP;
      steps++;
      if (this.active.length === 0) break;
    }
    if (steps >= 16) this.accumulator = 0; // avoid spiral of death after hitches
    // Render with interpolation between physics steps.
    const alpha = Phaser.Math.Clamp(this.accumulator / PHYSICS_STEP, 0, 1);
    this.trailTickMs += deltaMs;
    const emitTrail = this.trailTickMs >= 16;
    if (emitTrail) this.trailTickMs = 0;

    for (const a of this.active) {
      const rx = a.prevX + (a.x - a.prevX) * alpha;
      const ry = a.prevY + (a.y - a.prevY) * alpha;
      a.image.setPosition(rx, ry);
      a.image.setRotation(Math.atan2(a.vy, a.vx));
      this.lastProjectilePos = { x: Math.round(rx), y: Math.round(ry) };
      if (emitTrail) {
        const ang = Math.atan2(a.vy, a.vx);
        const tailLen = Math.min(20, Math.hypot(a.vx, a.vy) * 0.022);
        this.trailSamples.push({
          x0: rx - Math.cos(ang) * tailLen,
          y0: ry - Math.sin(ang) * tailLen,
          x1: rx,
          y1: ry,
          ageMs: 0,
          maxAgeMs: 140,
        });
      }
    }
    this.updateTrail(deltaMs);
  }

  private updateTrail(deltaMs: number): void {
    if (this.trailSamples.length > 72) {
      this.trailSamples.splice(0, this.trailSamples.length - 72);
    }
    this.trailGfx.clear();
    const alive: TrailSample[] = [];
    for (const s of this.trailSamples) {
      s.ageMs += deltaMs;
      if (s.ageMs >= s.maxAgeMs) continue;
      alive.push(s);
      const t = 1 - s.ageMs / s.maxAgeMs;
      this.trailGfx.lineStyle(2.4, 0xfff3b0, t * 0.65);
      this.trailGfx.beginPath();
      this.trailGfx.moveTo(s.x0, s.y0);
      this.trailGfx.lineTo(s.x1, s.y1);
      this.trailGfx.strokePath();
    }
    this.trailSamples = alive;
  }

  private stepPhysics(dt: number, targets: ArrowTarget[]): void {
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const done: Arrow[] = [];

    for (const a of this.active) {
      a.ageMs += dt * 1000;
      a.prevX = a.x;
      a.prevY = a.y;
      a.vy += GRAVITY * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      // Swept-circle CCD against every live balloon (moving-target aware):
      // balloon centre advanced to end-of-step; radius inflated by its travel.
      let bestTarget: ArrowTarget | null = null;
      let bestDist = Infinity;
      for (const t of targets) {
        const travel = Math.hypot(t.velX, t.velY) * dt;
        const d = segmentPointDistance(a.prevX, a.prevY, a.x, a.y, t.center.x, t.center.y);
        if (d <= t.radius + ARROW_RADIUS + travel * 0.5 && d < bestDist) {
          bestDist = d;
          bestTarget = t;
        }
      }
      if (bestTarget && !a.settled) {
        a.settled = true;
        this.lastShotResult = "hit";
        this.lastProjectilePos = { x: Math.round(a.x), y: Math.round(a.y) };
        const entry = this.shotLog.find((e) => e.id === a.id);
        if (entry) {
          entry.result = "hit";
          entry.endAgeMs = Math.round(a.ageMs);
        }
        this.callbacks.onHit(a, bestTarget.id);
        done.push(a);
        continue;
      }

      const offscreen = a.x < -140 || a.x > w + 140 || a.y < -160 || a.y > h + 140;
      if (!a.settled && (offscreen || a.ageMs > a.maxLifeMs)) {
        a.settled = true;
        this.lastShotResult = "miss";
        this.lastProjectilePos = { x: Math.round(a.x), y: Math.round(a.y) };
        const entry = this.shotLog.find((e) => e.id === a.id);
        if (entry) {
          entry.result = "miss";
          entry.endAgeMs = Math.round(a.ageMs);
        }
        this.callbacks.onMiss(a);
        done.push(a);
      }
    }

    for (const a of done) {
      a.alive = false;
      a.image.setVisible(false).setActive(false);
      this.pool.push(a.image);
      this.active = this.active.filter((x) => x !== a);
    }
  }

  clearAll(): void {
    for (const a of this.active) {
      a.image.setVisible(false).setActive(false);
      this.pool.push(a.image);
    }
    this.active = [];
    this.trailSamples = [];
    this.trailGfx.clear();
    this.accumulator = 0;
    this.lastProjectilePos = null;
    this.lastShotResult = "none";
  }

  destroy(): void {
    this.clearAll();
    this.trailGfx.destroy();
    for (const img of this.pool) img.destroy();
    this.pool = [];
  }
}
