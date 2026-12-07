import Phaser from "phaser";
import type { PoliticalCard } from "../../data/political-content";
import type { SeededRandom } from "../systems/SeededRandom";
import type { DifficultyConfig } from "../config/GameConfig";
import {
  computeEntryY,
  computeSpawnLanes,
  isBallisticallyReachable,
} from "../systems/ConeGeometry";
import { getCompositionProfile } from "../systems/Composition";

const DEG = Math.PI / 180;

export interface Balloon {
  id: number;
  image: Phaser.GameObjects.Image;
  promise: PoliticalCard;
  x: number; // logic position
  y: number;
  entryY: number;
  vx: number;
  vy: number;
  cruiseSpeed: number;
  /** World velocity estimate (for projectile CCD vs moving targets). */
  velX: number;
  velY: number;
  phase: number;
  ageMs: number;
  bornAtMs: number;
  hasEnteredView: boolean;
  fullyVisibleMs: number;
  inConeAtSpawn: boolean;
  maxBearingDeg: number;
  radius: number;
  baseScaleX: number;
  baseScaleY: number;
  destroyed: boolean;
}

export interface BalloonCallbacks {
  onEscape: (balloon: Balloon) => void;
}

export interface SpawnLogEntry {
  id: number;
  timeMs: number;
  x: number;
  y: number;
  entryY: number;
  elevDeg: number;
  vx: number;
  vy: number;
}

export interface SpawnDebug {
  spawned: number;
  inCone: number;
  invalidAttempts: number;
  configuredEntryY: number;
  lastSpawnX: number;
  lastSpawnY: number;
  maxBearingDeg: number;
  /** Recent entry heights (canvas y) — proves the entry line is consistent. */
  entryYs: number[];
  /** Full capped spawn log (all initial coordinates). */
  spawnLog: SpawnLogEntry[];
}

let nextId = 1;

/**
 * Right-side entry balloon spawning and horizontal corridor flight.
 *
 * Every balloon enters horizontally from beyond the right edge at ONE
 * authoritative vertical entry level (`playfield.top + 0.56 * playfield.height`,
 * calibrated into the 0–45° shooting envelope measured from the bow release
 * origin). After entering cleanly within ~350 ms, balloons travel
 * horizontally right-to-left with at most ±1.5% gameplay-height floating bob,
 * keeping every target reachable inside the 0–45° cone until it exits the
 * corridor.
 */
export class BalloonManager {
  private balloons: Balloon[] = [];
  private dying: Balloon[] = [];
  private readonly textureKey: string;
  private lastLaneIdx = -1;
  readonly debug: SpawnDebug = {
    spawned: 0,
    inCone: 0,
    invalidAttempts: 0,
    configuredEntryY: 0,
    lastSpawnX: 0,
    lastSpawnY: 0,
    maxBearingDeg: 0,
    entryYs: [],
    spawnLog: [],
  };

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
  visibleCount(viewWidth: number): number {
    return this.balloons.filter((b) => b.x <= viewWidth - b.radius * 0.3 && b.x >= 0).length;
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
    /** World x of the character's bow/right extreme; balloons never spawn left of it. */
    safeMinX?: number;
  }): Balloon | null {
    const { viewWidth, viewHeight, origin, hudBottom, config, speedPxPerSec, nowMs } = opts;
    const isPortraitPhone = viewWidth <= 600;
    const effectiveCap = isPortraitPhone
      ? Math.min(config.maxActiveBalloons, 3)
      : config.maxActiveBalloons;
    if (this.balloons.length >= effectiveCap) return null;

    // ---- sizing (composition profile; mobile portrait uses ~12.5vw, 40..56px) ----
    const profile = getCompositionProfile(viewWidth, viewHeight);
    let displayW: number;
    let displayH: number;
    if (profile.name === "desktop") {
      displayH = Phaser.Math.Clamp(viewHeight * 0.145, 76, 152) * config.balloonScale;
      displayW = displayH * (448 / 800);
    } else if (profile.name === "mobile-landscape") {
      displayH = Phaser.Math.Clamp(viewHeight * 0.19, 56, 120) * config.balloonScale;
      displayW = displayH * (448 / 800);
    } else if (profile.name === "tablet") {
      displayW = Phaser.Math.Clamp(viewWidth * profile.balloonDiameterFracW, 48, 72) * config.balloonScale;
      displayH = displayW * (800 / 448);
    } else {
      displayW = Phaser.Math.Clamp(viewWidth * profile.balloonDiameterFracW, 40, 56) * config.balloonScale;
      displayH = displayW * (800 / 448);
    }
    const radius = (182 / 448) * displayW;
    const bodyDiameter = radius * 2;
    const minSeparation = bodyDiameter * 1.45;

    // ---- predetermined right-side horizontal spawn lanes ----
    const gameplayTop = hudBottom;
    const gameplayH = Math.max(120, viewHeight - gameplayTop);
    const entryX = viewWidth + radius + 8;
    const lanes = computeSpawnLanes({
      playfieldTop: gameplayTop,
      viewWidth,
      viewHeight,
      originX: origin.x,
      originY: origin.y,
      radius,
    });
    const fallbackY = computeEntryY({
      playfieldTop: gameplayTop,
      viewHeight,
      originX: origin.x,
      originY: origin.y,
      entryX,
      radius,
    });

    // Pick a predetermined lane with maximum clearance from existing balloons
    // and avoid repeating the exact previous lane when alternatives exist.
    const candidates = lanes
      .map((y, idx) => {
        const minGap = this.balloons.reduce(
          (best, b) => Math.min(best, Math.hypot(b.x - entryX, b.y - y)),
          Infinity,
        );
        return { idx, y, minGap };
      })
      .filter((c) => c.minGap >= minSeparation);

    if (candidates.length === 0) {
      this.debug.invalidAttempts += 1;
      return null;
    }
    const nonRepeat = candidates.filter((c) => c.idx !== this.lastLaneIdx);
    const pool = nonRepeat.length > 0 ? nonRepeat : candidates;
    // Prefer best spacing, breaking ties via rng
    pool.sort((a, b) => b.minGap - a.minGap);
    const topTier = pool.filter((c) => c.minGap >= pool[0].minGap - radius * 0.5);
    const chosenLane = this.rng.pick(topTier);
    this.lastLaneIdx = chosenLane.idx;
    const entryY = chosenLane.y ?? fallbackY;
    this.debug.configuredEntryY = Math.round(lanes[1] ?? fallbackY);

    const entryElev = Math.atan2(origin.y - entryY, entryX - origin.x);
    const entryDist = Math.hypot(entryX - origin.x, entryY - origin.y);
    const safeMinX = opts.safeMinX ?? origin.x;
    const minDist = Math.max(
      safeMinX - origin.x + radius + 8,
      isPortraitPhone ? viewWidth * 0.45 : viewWidth * 0.22,
      96,
    );

    if (
      entryElev < 0 ||
      entryElev > 44 * DEG ||
      entryDist < minDist ||
      entryY < gameplayTop + radius ||
      entryX - displayW / 2 < safeMinX
    ) {
      this.debug.invalidAttempts += 1;
      return null;
    }

    // Corridor bounds & ballistic reachability along the horizontal path.
    const hAbove = Math.max(24, origin.y - entryY);
    const escapeX = Math.max(origin.x + hAbove / Math.tan(42 * DEG), safeMinX + radius * 0.8);
    const corridorLen = Math.max(70, (viewWidth - radius - 4) - escapeX);
    const midX = (entryX + escapeX) * 0.5;
    const viewDiag = Math.hypot(viewWidth, viewHeight);
    if (
      !isBallisticallyReachable(origin.x, origin.y, entryX, entryY, viewDiag, radius + 60) ||
      !isBallisticallyReachable(origin.x, origin.y, midX, entryY, viewDiag, radius + 60)
    ) {
      this.debug.invalidAttempts += 1;
      return null;
    }

    const promise = this.content.next();
    if (!promise) return null;

    // Horizontal cruise speed calibrated for ~2.5-3.5s visible dwell on mobile
    // and controlled corridor traversal on desktop; entry glides fully inside
    // within ~350 ms so targets are never clipped for long at the right edge.
    const diffScale = Math.pow(Math.max(0.5, speedPxPerSec / 70), 0.55);
    const isNarrow = viewWidth <= 600;
    const targetDwellSec = isNarrow ? 3.2 : viewWidth >= 1024 ? 5.8 : 4.2;
    const cruiseSpeed = isNarrow
      ? Phaser.Math.Clamp((corridorLen / targetDwellSec) * diffScale, 24, 85)
      : Phaser.Math.Clamp((corridorLen / targetDwellSec) * diffScale, 60, 290);
    const entryGlideSpeed = Math.max(cruiseSpeed, (radius * 2 + 16) / 0.35);
    const vx = -entryGlideSpeed;
    const vy = 0;

    const img = this.scene.add
      .image(entryX, entryY, this.textureKey)
      .setDisplaySize(displayW, displayH)
      .setDepth(25)
      .setRotation(this.rng.range(-0.04, 0.04))
      .setAlpha(0);
    this.scene.tweens.add({ targets: img, alpha: 1, duration: 160, ease: "Quad.easeOut" });

    const elevDeg = +(entryElev / DEG).toFixed(1);
    const balloon: Balloon = {
      id: nextId++,
      image: img,
      promise,
      x: entryX,
      y: entryY,
      entryY,
      vx,
      vy,
      cruiseSpeed,
      velX: vx,
      velY: 0,
      phase: this.rng.range(0, Math.PI * 2),
      ageMs: 0,
      bornAtMs: nowMs,
      hasEnteredView: false,
      fullyVisibleMs: 0,
      inConeAtSpawn: true,
      maxBearingDeg: elevDeg,
      radius,
      baseScaleX: img.scaleX,
      baseScaleY: img.scaleY,
      destroyed: false,
    };
    this.debug.spawned += 1;
    if (balloon.inConeAtSpawn) this.debug.inCone += 1;
    this.debug.lastSpawnX = Math.round(entryX);
    this.debug.lastSpawnY = Math.round(entryY);
    this.debug.maxBearingDeg = Math.max(this.debug.maxBearingDeg, elevDeg);
    this.debug.entryYs.push(Math.round(entryY));
    if (this.debug.entryYs.length > 20) this.debug.entryYs.shift();
    this.debug.spawnLog.push({
      id: balloon.id,
      timeMs: Math.round(nowMs),
      x: Math.round(entryX),
      y: Math.round(entryY),
      entryY: Math.round(entryY),
      elevDeg,
      vx: Math.round(vx),
      vy: 0,
    });
    if (this.debug.spawnLog.length > 150) this.debug.spawnLog.shift();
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
    safeMinX?: number,
  ): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const gameplayH = Math.max(120, viewHeight - hudBottom);
    const bobAmp = Math.min(8, gameplayH * 0.014); // <= 1.4% of gameplay height
    const escaped: Balloon[] = [];

    for (const b of this.balloons) {
      const prevX = b.x;
      const prevY = b.y;
      b.ageMs += deltaMs;

      // Transition promptly from entry glide to steady horizontal cruise once
      // inside the right edge so upper-lane targets never overshoot their corridor.
      const enteredNow = b.x <= viewWidth - b.radius - 2;
      if (enteredNow) b.hasEnteredView = true;
      const targetVx = enteredNow ? -b.cruiseSpeed : b.vx;
      b.vx += (targetVx - b.vx) * Math.min(1, 24 * dt);
      b.vy = 0;

      b.x += b.vx * dt;
      b.y = b.entryY;
      b.velX = dt > 0 ? (b.x - prevX) / dt : b.vx;
      b.velY = dt > 0 ? (b.y - prevY) / dt : 0;

      const bobY = Math.sin(b.ageMs * 0.0022 + b.phase) * bobAmp;
      const clampedImgY = Phaser.Math.Clamp(
        b.y + bobY,
        hudBottom + b.radius + 4,
        viewHeight - b.radius * 1.4,
      );
      b.image.setPosition(b.x, clampedImgY);
      b.image.setRotation(Math.sin(b.ageMs * 0.001 + b.phase) * 0.06);

      const u = b.x - origin.x;
      const v = origin.y - clampedImgY;
      const elevation = Math.atan2(v, u);
      const elevDeg = +(elevation / DEG).toFixed(1);

      const minX = Math.max(
        origin.x + Math.max(24, origin.y - b.entryY) / Math.tan(42.5 * DEG),
        (safeMinX ?? origin.x) + b.radius * 0.7,
      );
      if (
        b.hasEnteredView &&
        (b.x <= minX ||
          elevation > 43 * DEG ||
          elevation < -2 * DEG ||
          b.ageMs > 16000)
      ) {
        escaped.push(b);
        continue;
      }

      if (b.hasEnteredView && b.x <= viewWidth - b.radius) {
        b.fullyVisibleMs += deltaMs;
        if (elevDeg > b.maxBearingDeg) b.maxBearingDeg = elevDeg;
        if (elevDeg > this.debug.maxBearingDeg) this.debug.maxBearingDeg = elevDeg;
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
    this.debug.configuredEntryY = 0;
    this.debug.lastSpawnX = 0;
    this.debug.lastSpawnY = 0;
    this.debug.maxBearingDeg = 0;
    this.debug.entryYs = [];
    this.debug.spawnLog = [];
  }

  bodyCenter(b: Balloon): { x: number; y: number } {
    return { x: b.image.x, y: b.image.y - b.image.displayHeight * 0.14 };
  }

  destroy(): void {
    this.clearAll();
  }
}
