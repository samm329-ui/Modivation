import Phaser from "phaser";
import { ARROW_MAX_TURN_RATE, ARROW_LIFETIME_MS, MAX_ACTIVE_ARROWS } from "../config/GameConfig";
import { angleDelta, segmentPointDistance } from "../systems/ArmIK";

export interface ArrowTarget {
  id: number;
  center: { x: number; y: number };
  radius: number;
}

export interface Arrow {
  id: number;
  image: Phaser.GameObjects.Image;
  targetId: number;
  angle: number;
  speed: number;
  alive: boolean;
  ageMs: number;
  prevX: number;
  prevY: number;
  settled: boolean; // hit or miss already reported
}

export interface ArrowCallbacks {
  /** provider returns current target state or null if gone */
  onHit: (arrow: Arrow) => void;
  onMiss: (arrow: Arrow) => void;
}

let nextArrowId = 1;

/**
 * Guided (homing) arrows with a capped turn rate: they visibly fly, steer
 * smoothly toward a moving balloon, and stop reporting once settled.
 * Object-pooled images; max MAX_ACTIVE_ARROWS in flight.
 */
export class ArrowManager {
  private active: Arrow[] = [];
  private pool: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    private getTarget: (id: number) => ArrowTarget | null,
    private callbacks: ArrowCallbacks,
  ) {}

  get activeCount(): number {
    return this.active.length;
  }

  fire(origin: { x: number; y: number }, angle: number, targetId: number): Arrow | null {
    if (this.active.length >= MAX_ACTIVE_ARROWS) return null;
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, "rahul-arrow").setDepth(28);
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const diag = Math.hypot(w, h);
    const len = Phaser.Math.Clamp(Math.min(w, h) * 0.24, 92, 185);
    img.setDisplaySize(len, (len * 89) / 609);
    img.setPosition(origin.x, origin.y);
    img.setRotation(angle);
    img.setVisible(true).setActive(true).setAlpha(1).clearTint();
    const arrow: Arrow = {
      id: nextArrowId++,
      image: img,
      targetId,
      angle,
      speed: Phaser.Math.Clamp(diag * 0.85, 750, 1150),
      alive: true,
      ageMs: 0,
      prevX: origin.x,
      prevY: origin.y,
      settled: false,
    };
    this.active.push(arrow);
    return arrow;
  }

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const done: Arrow[] = [];

    for (const a of this.active) {
      a.ageMs += deltaMs;
      a.prevX = a.image.x;
      a.prevY = a.image.y;
      const target = this.getTarget(a.targetId);
      if (target) {
        const desired = Math.atan2(target.center.y - a.image.y, target.center.x - a.image.x);
        const delta = angleDelta(desired, a.angle);
        const maxTurn = ARROW_MAX_TURN_RATE * dt;
        a.angle += Phaser.Math.Clamp(delta, -maxTurn, maxTurn);
      }
      a.image.x += Math.cos(a.angle) * a.speed * dt;
      a.image.y += Math.sin(a.angle) * a.speed * dt;
      a.image.setRotation(a.angle);

      if (target && !a.settled) {
        const d = segmentPointDistance(
          a.prevX, a.prevY, a.image.x, a.image.y, target.center.x, target.center.y,
        );
        if (d <= target.radius + 8) {
          a.settled = true;
          this.callbacks.onHit(a);
          done.push(a);
          continue;
        }
      }

      const offscreen =
        a.image.x < -140 || a.image.x > w + 140 || a.image.y < -140 || a.image.y > h + 140;
      if (!a.settled && (offscreen || a.ageMs > ARROW_LIFETIME_MS)) {
        a.settled = true;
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
  }

  destroy(): void {
    this.clearAll();
    for (const img of this.pool) img.destroy();
    this.pool = [];
  }
}
