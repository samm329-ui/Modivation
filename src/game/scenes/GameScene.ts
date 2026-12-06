import Phaser from "phaser";
import type { PoliticalCard } from "../../data/political-content";
import {
  GAME_DURATION_SECONDS,
  MAX_ACTIVE_ARROWS,
  DIFFICULTIES,
  type Difficulty,
} from "../config/GameConfig";
import type { SceneHooks, HudSnapshot } from "../GameBridge";
import { GameStateMachine, type GameState } from "../systems/GameStateMachine";
import { ScoreManager } from "../systems/ScoreManager";
import { DifficultyManager } from "../systems/DifficultyManager";
import { PoliticalContentManager, todayIsoLocal } from "../systems/PoliticalContentManager";
import { SeededRandom } from "../systems/SeededRandom";
import { AudioManager } from "../systems/AudioManager";
import { RahulRig } from "../character/RahulRig";
import { RahulAnimator } from "../character/RahulAnimator";
import { BalloonManager, type Balloon } from "../balloons/BalloonManager";
import { ArrowManager, type Arrow } from "../projectiles/ArrowManager";
import { CONE_MAX, CONE_MIN } from "../systems/ConeGeometry";
import { Effects, ensureEffectTextures } from "../effects/Effects";
import { sceneHandoff } from "../hooks";

const RIG_TEST_TARGET_ID = -1;
const DURATION_MS = GAME_DURATION_SECONDS * 1000;

/**
 * Main scene: owns the state machine, the single authoritative game clock,
 * spawning, shooting, scoring and effects. The DOM app-controller (main.ts)
 * renders screens/HUD and calls public methods here; communication goes
 * through SceneHooks callbacks + these methods — never direct DOM access,
 * except the rig-test hint handled by the controller.
 */
export class GameScene extends Phaser.Scene {
  private hooks: SceneHooks | null = null;
  private machine = new GameStateMachine();
  private score = new ScoreManager();
  private difficulty!: DifficultyManager;
  private difficultyId: Difficulty = "normal";
  private content!: PoliticalContentManager;
  private rng = new SeededRandom((Date.now() % 2147483647) || 1);
  private rig!: RahulRig;
  private animator!: RahulAnimator;
  private balloons!: BalloonManager;
  private arrows!: ArrowManager;
  private effects!: Effects;
  private bg!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private decor: Phaser.GameObjects.Image[] = [];
  private elapsedMs = 0;
  private spawnTimerMs = 0;
  private lastHudSecond = -1;
  private lastHudStatsKey = "";
  private prevMultiplier = 1;
  private rigTest = false;
  private testTarget: Phaser.GameObjects.Image | null = null;
  private testTargetId = RIG_TEST_TARGET_ID;
  /** Set from main.ts (sound toggle lives in the controller/storage). */
  audio: AudioManager = new AudioManager(true);
  /** Reduced-motion preference, set from main.ts. */
  reducedMotion = false;
  private destroyed = false;

  constructor() {
    super("Game");
  }

  init(data: { hooks?: SceneHooks; rigTest?: boolean; reducedMotion?: boolean }): void {
    this.hooks = data.hooks ?? sceneHandoff.hooks;
    this.rigTest = !!(data.rigTest ?? sceneHandoff.rigTest);
    this.reducedMotion = !!(data.reducedMotion ?? sceneHandoff.reducedMotion);
    this.destroyed = false;
    this.machine = new GameStateMachine();
    this.machine.onChange = (_from, to) => this.hooks?.onStateChange(to);
    this.difficultyId = "normal";
    this.difficulty = new DifficultyManager(this.difficultyId);
    this.score = new ScoreManager();
    this.elapsedMs = 0;
    this.lastHudSecond = -1;
    this.prevMultiplier = 1;
  }

  create(): void {
    ensureEffectTextures(this);
    const w = this.scale.width;
    const h = this.scale.height;

    this.bg = this.add.image(w / 2, h / 2, "parliament-bg").setDepth(0);
    this.layoutBackground();

    this.rig = new RahulRig(this);
    this.shadow = this.add.image(0, 0, "fx-shadow").setDepth(10).setAlpha(0.8);

    this.animator = new RahulAnimator(this, this.rig);
    this.animator.onShootSound = () => this.audio.shoot();

    this.content = new PoliticalContentManager(this.rng.fork(), todayIsoLocal());
    this.balloons = new BalloonManager(this, this.rng.fork(), this.content, {
      onEscape: (b) => this.handleEscape(b),
    });
    this.arrows = new ArrowManager(
      this,
      () => this.arrowTargets(),
      {
        onHit: (a, targetId) => this.handleArrowHit(a, targetId),
        onMiss: (a) => this.handleArrowMiss(a),
      },
    );
    this.effects = new Effects(this, this.reducedMotion);

    this.rig.layout(w, h);
    this.layoutShadow();
    if (!this.rigTest) this.spawnDecor();

    this.scale.on("resize", this.onResize, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.destroyed = true;
      this.scale.off("resize", this.onResize, this);
      this.arrows?.destroy();
      this.balloons?.destroy();
      this.effects?.destroy();
      this.animator?.destroy();
      this.rig?.destroy();
    });

    if (this.rigTest) {
      this.setupRigTest();
    } else {
      // Tap-anywhere shooting on the canvas (DOM HUD controls sit above it).
      this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        this.tryShootAt(pointer.x, pointer.y);
      });
    }
    this.applyAimReady();
    this.hooks?.onReady?.();
    this.hooks?.onStateChange(this.machine.state);
  }

  private applyAimReady(): void {
    this.rig.setAimAngle(0);
    this.rig.setDrawAmount(0);
    this.rig.setNockedVisible(true);
  }

  // ---------------------------------------------------------------- layout
  private onResize(gameSize: Phaser.Structs.Size): void {
    this.layoutBackground();
    this.rig?.layout(gameSize.width, gameSize.height);
    this.layoutShadow();
  }

  private layoutBackground(): void {
    if (!this.bg?.active) return;
    const w = this.scale.width;
    const h = this.scale.height;
    // Correction pass: dedicated landscape asset for wide screens — the
    // portrait image is never stretched across a desktop viewport.
    const landscape = w / Math.max(1, h) >= 1.1 && this.textures.exists("parliament-bg-landscape");
    const key = landscape ? "parliament-bg-landscape" : "parliament-bg";
    if (this.bg.texture.key !== key) this.bg.setTexture(key);
    const tex = this.textures.get(key).getSourceImage();
    const iw = (tex as HTMLImageElement)?.width ?? 941;
    const ih = (tex as HTMLImageElement)?.height ?? 1672;
    const s = Math.max(w / iw, h / ih);
    this.bg.setDisplaySize(iw * s, ih * s).setPosition(w / 2, h / 2);
  }

  /** Bottom edge of the DOM HUD (+ ticker reserve) in canvas px — balloons never enter this strip. */
  private hudBottomPx(): number {
    return Phaser.Math.Clamp(this.scale.height * 0.27, 150, 230);
  }

  private layoutShadow(): void {
    if (!this.shadow?.active || !this.rig) return;
    const s = this.rig.scaleFactor;
    this.shadow
      .setDisplaySize(620 * s, 52 * s)
      .setPosition(this.rig.root.x + 250 * s, this.scale.height - 16);
  }

  // ------------------------------------------------------------- decor / home
  private spawnDecor(): void {
    this.clearDecor();
    const w = this.scale.width;
    const h = this.scale.height;
    const texKey = this.textures.exists("modi-balloon") ? "modi-balloon" : "modi-balloon-fallback";
    const spots = [
      { x: 0.85, y: 0.36, s: 0.15 },
      { x: 0.68, y: 0.3, s: 0.11 },
      { x: 0.94, y: 0.55, s: 0.12 },
    ];
    for (const spot of spots) {
      const img = this.add
        .image(w * spot.x, h * spot.y, texKey)
        .setDepth(5)
        .setDisplaySize(h * spot.s * 0.56, h * spot.s)
        .setAlpha(0.92)
        .setData({ phase: this.rng.range(0, 6), speed: this.rng.range(14, 26) });
      this.decor.push(img);
    }
  }

  private clearDecor(): void {
    for (const d of this.decor) if (d.active) d.destroy();
    this.decor = [];
  }

  private updateDecor(deltaMs: number, timeMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const d of this.decor) {
      const phase = d.getData("phase") as number;
      const speed = d.getData("speed") as number;
      d.y -= speed * dt;
      d.x += Math.sin(timeMs * 0.001 + phase) * 12 * dt;
      if (d.y < -120) d.y = this.scale.height + 120;
    }
  }

  // -------------------------------------------------------------- public API
  get state(): GameState {
    return this.machine.state;
  }

  /** HOME / PAUSED / GAME_OVER -> COUNTDOWN. Full reset of the session. */
  startRun(difficulty: Difficulty): boolean {
    if (this.rigTest) return false;
    if (this.scene.isPaused()) this.scene.resume();
    this.difficultyId = difficulty;
    this.difficulty.setDifficulty(difficulty);
    this.resetSessionEntities();
    if (!this.machine.transition("COUNTDOWN")) {
      // From PLAYING (should not happen via UI) — force through HOME first.
      this.machine.force("HOME");
      if (!this.machine.transition("COUNTDOWN")) return false;
    }
    return true;
  }

  /** Called by the controller when the 3-2-1-GO sequence finishes. */
  beginPlay(): void {
    if (this.machine.state !== "COUNTDOWN") return;
    if (!this.machine.transition("PLAYING")) return;
    this.clearDecor();
    this.elapsedMs = 0;
    this.spawnTimerMs = 320; // short grace before the first balloon
    this.lastHudSecond = -1;
    this.prevMultiplier = 1;
    this.emitHud(true);
  }

  /** Abort a countdown (e.g. tab hidden) back home. */
  abortCountdownToHome(): void {
    if (this.machine.state === "COUNTDOWN") {
      this.resetSessionEntities();
      this.machine.force("HOME");
      this.spawnDecor();
    }
  }

  pauseGame(): boolean {
    if (!this.machine.isPlaying) return false;
    if (!this.machine.transition("PAUSED")) return false;
    this.scene.pause();
    return true;
  }

  resumeGame(): boolean {
    if (this.machine.state !== "PAUSED" && this.machine.state !== "REVEAL") return false;
    const ok = this.machine.resume();
    if (ok) this.scene.resume();
    return ok;
  }

  openReveal(): boolean {
    if (!this.machine.isPlaying) return false;
    if (!this.machine.transition("REVEAL")) return false;
    this.scene.pause();
    return true;
  }

  closeReveal(): boolean {
    if (this.machine.state !== "REVEAL") return false;
    const ok = this.machine.resume();
    if (ok) this.scene.resume();
    return ok;
  }

  goHome(): void {
    if (this.scene.isPaused()) this.scene.resume();
    this.resetSessionEntities();
    this.machine.force("HOME");
    this.spawnDecor();
  }

  setPreferredDifficulty(d: Difficulty): void {
    this.difficultyId = d;
    this.difficulty.setDifficulty(d);
  }

  private resetSessionEntities(): void {
    this.balloons?.clearAll();
    this.balloons?.resetDebug();
    this.debugZoneTimesMs.length = 0;
    this.debugProjTimesMs.length = 0;
    this.debugComboResets = { miss: 0, timeout: 0 };
    this.debugMaxArrows = 0;
    this.arrows?.clearAll();
    this.effects?.clearAll();
    this.animator?.reset();
    this.score.reset();
    this.content?.resetSession();
    this.elapsedMs = 0;
    this.spawnTimerMs = 0;
    this.lastHudSecond = -1;
    this.prevMultiplier = 1;
    this.applyAimReady();
  }

  // --------------------------------------------------------------- gameplay
  /**
   * Tap-anywhere shooting: any pointerdown in the gameplay area fires a
   * ballistic arrow toward the tap point (clamped into the ±40° cone).
   * No balloon needs to be tapped; hits are decided by real trajectory
   * collision, so misses are possible. HUD taps never reach the canvas
   * (DOM controls sit above it) and the HUD strip is excluded explicitly.
   */
  private tryShootAt(x: number, y: number): void {
    if (!this.machine.isPlaying || this.destroyed) return;
    if (y < this.hudBottomPx()) return;
    const inFlight = this.arrows.activeCount + this.animator.queuedCount;
    if (inFlight >= MAX_ACTIVE_ARROWS) return;
    const grip = this.rig.getBowGripWorld();
    const dx = x - grip.x;
    const dy = y - grip.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 90) return; // too close to the bow — accidental tap
    const clampedAngle = Phaser.Math.Clamp(Math.atan2(dy, dx), CONE_MIN, CONE_MAX);
    const aimPoint = {
      x: grip.x + Math.cos(clampedAngle) * dist,
      y: grip.y + Math.sin(clampedAngle) * dist,
    };
    this.animator.requestShot({
      getTarget: () => aimPoint,
      onRelease: (origin) => {
        if (!this.machine.isPlaying) return;
        const arrow = this.arrows.fireBallistic(origin, aimPoint);
        if (arrow) this.score.registerShotFired();
      },
    });
  }

  private handleEscape(balloon: Balloon): void {
    if (this.destroyed) return;
    this.debugZoneTimesMs.push(this.elapsedMs - balloon.bornAtMs);
    // Escapes are recorded separately and do NOT reset the streak (correction pass).
    this.score.registerEscape();
    this.emitHud();
  }

  private arrowTargets(): Array<{
    id: number;
    center: { x: number; y: number };
    radius: number;
    velX: number;
    velY: number;
  }> {
    if (this.rigTest) {
      if (!this.testTarget) return [];
      return [
        {
          id: this.testTargetId,
          center: { x: this.testTarget.x, y: this.testTarget.y },
          radius: 64,
          velX: 0,
          velY: 0,
        },
      ];
    }
    return this.balloons.liveTargets().map((b) => ({
      id: b.id,
      center: this.balloons.bodyCenter(b),
      radius: b.radius,
      velX: b.velX,
      velY: b.velY,
    }));
  }

  private handleArrowHit(arrow: Arrow, targetId: number): void {
    if (this.rigTest) {
      this.audio.pop();
      this.effects.scorePopup(arrow.image.x, arrow.image.y - 30, 10, 1);
      return;
    }
    const balloon = this.balloons.liveById(targetId);
    if (!balloon) return;
    if (!this.balloons.beginDestroy(balloon)) return; // idempotent — scored once
    if (!this.machine.isPlaying) {
      this.balloons.finishDestroy(balloon);
      return;
    }
    const center = this.balloons.bodyCenter(balloon);
    const isControversy = balloon.promise.type === "current_controversy";
    const award = this.score.registerHit(this.elapsedMs, isControversy);
    const mult = this.score.currentMultiplier();
    this.audio.pop();
    if (mult > 1) this.audio.combo(mult);
    this.debugZoneTimesMs.push(this.elapsedMs - balloon.bornAtMs);
    this.debugProjTimesMs.push(arrow.ageMs);
    this.effects.burst(balloon.image, center.x, center.y, () =>
      this.balloons.finishDestroy(balloon),
    );
    // Correction pass: no falling card entity — the reveal is a compact text ticker (DOM).
    this.effects.scorePopup(center.x, center.y - 10, award, mult);
    if (mult > this.prevMultiplier && mult > 1) {
      this.hooks?.onComboTier(mult);
    }
    this.prevMultiplier = mult;
    this.hooks?.onReveal(balloon.promise);
    this.emitHud(true);
  }

  private handleArrowMiss(arrow: Arrow): void {
    if (this.rigTest) return;
    if (!this.machine.isPlaying) return;
    this.debugProjTimesMs.push(arrow.ageMs);
    if (this.score.stats.streak > 0) this.debugComboResets.miss += 1;
    this.score.registerMiss();
    this.audio.miss();
    this.prevMultiplier = 1;
    this.emitHud();
  }

  private readonly debugZoneTimesMs: number[] = [];
  private readonly debugProjTimesMs: number[] = [];
  private debugComboResets = { miss: 0, timeout: 0 };
  private debugMaxArrows = 0;

  /** Developer-only metrics for the debug overlay (toggle with ` or ?debug=1). */
  getDebugStats(): Record<string, number | string> {
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
    const s = this.score.stats;
    return {
      spawned: this.balloons?.debug.spawned ?? 0,
      inCone: this.balloons?.debug.inCone ?? 0,
      invalidSpawns: this.balloons?.debug.invalidAttempts ?? 0,
      avgZoneMs: avg(this.debugZoneTimesMs),
      hits: s.hits,
      misses: s.misses,
      escaped: s.escaped,
      shots: s.shotsFired,
      avgProjMs: avg(this.debugProjTimesMs),
      maxArrows: this.debugMaxArrows,
      comboResetMiss: this.debugComboResets.miss,
      comboResetTimeout: this.debugComboResets.timeout,
      streak: s.streak,
      activeBalloons: this.balloons?.activeCount ?? 0,
      queuedShots: this.animator?.queuedCount ?? 0,
      animatorBusy: this.animator?.busy ? 1 : 0,
      state: this.machine.state,
    };
  }

  private spawnStep(deltaMs: number): void {
    this.spawnTimerMs -= deltaMs;
    if (this.spawnTimerMs > 0) return;
    const cfg = DIFFICULTIES[this.difficultyId];
    const baseInterval = this.difficulty.spawnIntervalAt(
      this.elapsedMs / 1000,
      GAME_DURATION_SECONDS,
    );
    this.spawnTimerMs = baseInterval * this.rng.range(0.85, 1.15);
    if (this.balloons.activeCount >= cfg.maxActiveBalloons) return;
    const speed = this.difficulty.balloonSpeedAt(this.elapsedMs / 1000, GAME_DURATION_SECONDS);
    const origin = this.rig.getBowGripWorld();
    const hudBottom = this.hudBottomPx();
    const spawn = (sp: number) =>
      this.balloons.spawn({
        viewWidth: this.scale.width,
        viewHeight: this.scale.height,
        origin: { x: origin.x, y: origin.y },
        hudBottom,
        config: cfg,
        speedPxPerSec: sp,
        nowMs: this.elapsedMs,
      });
    spawn(speed);
    // Occasional paired spawn in the intense stages.
    if (
      this.difficulty.wantsGroupSpawn(this.elapsedMs / 1000, this.balloons.activeCount, this.rng.next()) &&
      this.balloons.activeCount < cfg.maxActiveBalloons
    ) {
      spawn(speed * this.rng.range(0.9, 1.12));
    }
  }

  private finishGame(): void {
    if (this.machine.state !== "PLAYING") return;
    this.arrows.clearAll();
    this.balloons.clearAll();
    this.animator.reset();
    if (!this.machine.transition("GAME_OVER")) {
      this.machine.force("GAME_OVER");
    }
    this.audio.gameOver();
    const s = this.score.stats;
    this.hooks?.onGameOver({
      difficulty: this.difficultyId,
      score: s.score,
      accuracy: this.score.accuracy(),
      hits: s.hits,
      misses: s.misses,
      escaped: s.escaped,
      highestCombo: s.highestCombo,
      promisesRevealed: s.promisesRevealed,
      controversiesRevealed: s.controversiesRevealed,
      shotsFired: s.shotsFired,
    });
    this.spawnDecor();
  }

  private emitHud(force = false): void {
    const remainingMs = Math.max(0, DURATION_MS - this.elapsedMs);
    const second = Math.ceil(remainingMs / 1000);
    const s = this.score.stats;
    const key = `${s.score}|${s.hits}|${s.misses}|${s.escaped}|${s.shotsFired}|${s.streak}`;
    if (!force && second === this.lastHudSecond && key === this.lastHudStatsKey) return;
    this.lastHudSecond = second;
    this.lastHudStatsKey = key;
    const hud: HudSnapshot = {
      stats: { ...s },
      remainingMs,
      durationMs: DURATION_MS,
      difficulty: this.difficultyId,
    };
    this.hooks?.onHud(hud);
  }

  // ---------------------------------------------------------------- rig test
  private setupRigTest(): void {
    const texKey = this.textures.exists("modi-balloon") ? "modi-balloon" : "modi-balloon-fallback";
    this.testTarget = this.add
      .image(this.scale.width * 0.7, this.scale.height * 0.4, texKey)
      .setDepth(25)
      .setDisplaySize(110, 196);
    this.input.setDefaultCursor("crosshair");
    const shootAtPointer = () => {
      if (!this.testTarget) return;
      this.animator.requestShot({
        getTarget: () => ({ x: this.testTarget?.x ?? 0, y: this.testTarget?.y ?? 0 }),
        onRelease: (origin) => {
          if (!this.testTarget) return;
          const arrow = this.arrows.fireBallistic(origin, {
            x: this.testTarget.x,
            y: this.testTarget.y,
          });
          if (arrow) this.score.registerShotFired();
        },
      });
    };
    this.input.on("pointerdown", shootAtPointer);
    this.input.keyboard?.on("keydown-SPACE", shootAtPointer);
  }

  private updateRigTest(time: number, delta: number): void {
    const pointer = this.input.activePointer;
    if (this.testTarget) {
      this.testTarget.x += (pointer.x - this.testTarget.x) * Math.min(1, delta * 0.012);
      this.testTarget.y += (pointer.y - this.testTarget.y) * Math.min(1, delta * 0.012);
      this.testTarget.setRotation(Math.sin(time * 0.001) * 0.08);
      // Aim preview: bow follows the pointer target continuously.
      const angle = this.rig.aimAngleTo(this.testTarget.x, this.testTarget.y);
      if (!this.animator.busy) this.rig.setAimAngle(angle);
    }
    this.rig.idleTick(time);
    this.arrows.update(delta);
  }

  // ------------------------------------------------------------------- loop
  update(time: number, delta: number): void {
    if (this.destroyed) return;
    if (this.rigTest) {
      this.updateRigTest(time, delta);
      return;
    }
    const state = this.machine.state;
    if (state === "HOME" || state === "GAME_OVER") {
      this.rig.idleTick(time);
      this.updateDecor(delta, time);
      this.effects.update(delta);
      return;
    }
    if (state !== "PLAYING") return; // COUNTDOWN handled by DOM; PAUSED/REVEAL freeze via scene.pause()

    const dt = Math.min(delta, 100);
    this.elapsedMs += dt;
    if (this.elapsedMs >= DURATION_MS) {
      this.elapsedMs = DURATION_MS;
      this.emitHud(true);
      this.finishGame();
      return;
    }

    this.spawnStep(dt);
    const grip = this.rig.getBowGripWorld();
    this.balloons.update(dt, { x: grip.x, y: grip.y }, this.scale.width, this.scale.height, this.hudBottomPx());
    this.arrows.update(dt);
    this.debugMaxArrows = Math.max(this.debugMaxArrows, this.arrows.activeCount);
    this.effects.update(dt);
    this.rig.idleTick(time);

    if (this.score.expireComboIfStale(this.elapsedMs)) {
      this.debugComboResets.timeout += 1;
      this.prevMultiplier = 1;
    }
    this.emitHud();
  }
}
