import type Phaser from "phaser";
import {
  toPoliticalReveal,
  type PoliticalCard,
  type PoliticalReveal,
} from "../data/political-content";
import type { Difficulty } from "../game/config/GameConfig";
import { DIFFICULTIES, GAME_DURATION_SECONDS } from "../game/config/GameConfig";
import type { SceneHooks, HudSnapshot, RunResult } from "../game/GameBridge";
import type { GameScene } from "../game/scenes/GameScene";
import type { GameState } from "../game/systems/GameStateMachine";
import { GameStorage } from "../game/systems/Storage";
import { performanceRating, type SessionStats } from "../game/systems/ScoreManager";
import { canvasToBlob, renderScoreCard } from "./ShareCard";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

function fmtTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fmtAccuracy(acc: number): string {
  return `${acc.toFixed(1).replace(/\.0$/, "")}%`;
}

/**
 * DOM application controller: screens, HUD, countdown, pause/reveal sheets,
 * sharing, keyboard, visibility handling and LocalStorage. It talks to the
 * Phaser scene only through SceneHooks + the GameScene public API.
 */
export class AppController {
  readonly hooks: SceneHooks;
  private storage = new GameStorage();
  private scene: GameScene | null = null;
  private selectedDifficulty: Difficulty;
  private lastHud: HudSnapshot | null = null;
  private lastCard: PoliticalCard | null = null;
  private lastResult: RunResult | null = null;
  private countdownTimers: number[] = [];
  private state: GameState = "HOME";
  private readonly rigTest: boolean;
  private menuMusic: HTMLAudioElement | null = null;
  private gameplayMusic: HTMLAudioElement | null = null;
  /** True while the browser refuses audible playback until a user gesture. */
  private soundBlocked = false;

  constructor(private getScene: () => GameScene | null) {
    this.rigTest = new URLSearchParams(location.search).has("rigtest");
    this.selectedDifficulty = this.storage.get().preferredDifficulty;
    this.hooks = {
      onLoadProgress: (p) => this.onLoadProgress(p),
      onLoadFailed: (missing) => this.onLoadFailed(missing),
      onBalloonFallback: () => console.warn("[Modi Promise Pop] Balloon artwork failed to load — using procedural fallback."),
      onReady: () => this.onReady(),
      onStateChange: (s) => this.onStateChange(s),
      onHud: (hud) => this.onHud(hud),
      onReveal: (card) => this.onReveal(card),
      onComboTier: (mult) => this.onComboTier(mult),
      onHaptic: (pattern) => this.haptic(pattern),
      onGameOver: (result) => this.onGameOver(result),
    };
    this.bind();
    if (new URLSearchParams(location.search).has("debug")) this.setDebugEnabled(true);
    this.syncSoundButton();
    this.selectDifficulty(this.selectedDifficulty, false);
  }

  get audioEnabled(): boolean {
    return this.storage.get().soundEnabled;
  }

  private sceneRef(): GameScene | null {
    if (!this.scene) this.scene = this.getScene();
    return this.scene;
  }

  // ------------------------------------------------------------------- DOM
  private bind(): void {
    const click = (id: string, fn: () => void) => {
      const el = $(id);
      el.addEventListener("pointerdown", (e) => e.stopPropagation());
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.unlockAudio();
        fn();
      });
    };

    click("btn-start", () => this.startFromHome());
    click("btn-again", () => this.startRun());
    click("btn-share", () => void this.shareScore());
    click("btn-save-card", () => void this.saveScoreCard());
    click("btn-sound", () => this.toggleSound());
    click("sound-hint", () => this.syncMenuMusic());
    click("btn-pause", () => this.sceneRef()?.pauseGame());

    $("btn-home-top").addEventListener("click", () => {
      this.unlockAudio();
      const scene = this.sceneRef();
      if (!scene) return;
      if (this.state === "PLAYING") {
        // Leaving mid-run is destructive: pause first, then confirm.
        if (scene.pauseGame()) this.showConfirm("home");
      } else if (this.state === "COUNTDOWN") {
        this.cancelCountdown();
        scene.abortCountdownToHome();
      } else if (this.state === "PAUSED") {
        this.showConfirm("home");
      } else {
        scene.closeReveal();
        scene.goHome();
        this.startMenuMusicFromGesture();
      }
    });

    click("btn-resume", () => this.sceneRef()?.resumeGame());
    click("btn-home-pause", () => this.showConfirm("home"));
    click("btn-home-results", () => {
      this.sceneRef()?.goHome();
      this.startMenuMusicFromGesture();
    });
    click("btn-restart-pause", () => this.showConfirm("restart"));
    click("btn-restart-cancel", () => this.hideConfirms());
    click("btn-restart-confirm", () => this.startRun());
    click("btn-home-confirm", () => {
      this.hideConfirms();
      this.sceneRef()?.goHome();
      this.startMenuMusicFromGesture();
    });
    click("btn-home-cancel", () => this.hideConfirms());
    click("btn-howto-pause", () => this.show("screen-howto"));
    click("btn-sound-pause", () => this.toggleSound());
    click("btn-countdown-cancel", () => {
      this.cancelCountdown();
      this.sceneRef()?.abortCountdownToHome();
    });

    document.querySelectorAll<HTMLButtonElement>(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.unlockAudio();
        this.selectDifficulty(btn.dataset.difficulty as Difficulty, true);
      });
    });

    click("btn-howto", () => this.show("screen-howto"));
    click("btn-howto-close", () => {
      if (this.state === "HOME" && !this.rigTest) {
        // The button says "Let's play" — so actually start the run.
        this.startFromHome();
        return;
      }
      this.hide("screen-howto");
      if (!this.storage.get().tutorialSeen) this.storage.setTutorialSeen();
    });
    click("btn-about", () => this.show("screen-about"));
    click("btn-about-close", () => this.hide("screen-about"));
    click("btn-stats-home", () => {
      this.fillStats();
      this.show("screen-stats");
    });
    click("btn-stats-close", () => this.hide("screen-stats"));
    click("btn-loading-retry", () => location.reload());

    // Main-menu music: HTMLAudioElement is separate from the Web Audio SFX,
    // but follows the same sound preference.
    this.menuMusic = document.getElementById("menu-music") as HTMLAudioElement | null;
    if (this.menuMusic) {
      this.menuMusic.loop = true;
      this.menuMusic.volume = 0.35;
      this.menuMusic.addEventListener("playing", () => {
        this.soundBlocked = false;
        this.updateSoundHint();
      });
      // Try right away: the browser allows this for returning visitors (or
      // when autoplay is permitted); otherwise the first gesture starts it.
      void this.menuMusic.play().catch((err: unknown) => this.onMenuMusicBlocked(err));
    }
    this.gameplayMusic = document.getElementById("gameplay-music") as HTMLAudioElement | null;
    if (this.gameplayMusic) {
      this.gameplayMusic.loop = true;
      this.gameplayMusic.volume = 0.35; // same normal level as the menu music
    }
    const onFirstGesture = () => {
      this.syncMenuMusic();
      this.syncGameplayMusic();
    };
    // Some browsers (mobile Safari, in-app webviews) only treat
    // click/touchend as a valid gesture for audio, not pointerdown, so
    // listen for all of them. syncMenuMusic() is a no-op once playing.
    document.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onFirstGesture, { capture: true });
    document.addEventListener("click", onFirstGesture, { capture: true });
    document.addEventListener("touchend", onFirstGesture, { capture: true, passive: true });


    document.addEventListener("keydown", (e) => this.onKeyDown(e));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        this.syncMenuMusic();
        return;
      }
      this.pauseMenuMusic();
      this.cancelCountdown();
      const scene = this.sceneRef();
      if (!scene) return;
      if (this.state === "COUNTDOWN") scene.abortCountdownToHome();
      else if (this.state === "PLAYING") scene.pauseGame();
    });
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const scene = this.sceneRef();
    if (!scene) return;
    const key = e.key.toLowerCase();
    if (key === "m") {
      this.toggleSound();
      return;
    }
    if (e.code === "Backquote") {
      this.setDebugEnabled(!this.debugEnabled);
      return;
    }
    if (this.state === "REVEAL") {
      if (key === "escape" || key === "enter") scene.closeReveal();
      return;
    }
    if (key === " ") {
      e.preventDefault();
      this.unlockAudio();
      if (this.state === "PLAYING") scene.pauseGame();
      else if (this.state === "PAUSED") scene.resumeGame();
      return;
    }
    if (key === "escape") {
      if (this.state === "COUNTDOWN") {
        this.cancelCountdown();
        scene.abortCountdownToHome();
      } else if (this.state === "PLAYING") {
        scene.pauseGame();
      } else if (this.state === "PAUSED") {
        if (!this.isHidden("pause-confirm") || !this.isHidden("home-confirm")) this.hideConfirms();
        else scene.resumeGame();
      } else if (!this.isHidden("screen-howto")) this.hide("screen-howto");
      else if (!this.isHidden("screen-about")) this.hide("screen-about");
      else if (!this.isHidden("screen-stats")) this.hide("screen-stats");
      return;
    }
    if (key === "enter") {
      if (this.state === "HOME" && this.isHidden("screen-howto") && this.isHidden("screen-about")) {
        this.startFromHome();
      } else if (this.state === "GAME_OVER" && this.isOverlayHidden()) {
        this.startRun();
      }
      return;
    }
    if (key === "r") {
      if (this.state === "PAUSED") this.showConfirm("restart");
      else if (this.state === "GAME_OVER") this.startRun();
    }
  }

  private isOverlayHidden(): boolean {
    return (
      this.isHidden("screen-howto") &&
      this.isHidden("screen-about") &&
      this.isHidden("screen-stats")
    );
  }

  private isHidden(id: string): boolean {
    return $(id).classList.contains("hidden-screen");
  }
  private show(id: string): void {
    $(id).classList.remove("hidden-screen");
  }
  private hide(id: string): void {
    $(id).classList.add("hidden-screen");
  }

  /** Only one confirmation is shown at a time inside the pause dialog. */
  private showConfirm(kind: "restart" | "home"): void {
    $("pause-confirm").classList.toggle("hidden-screen", kind !== "restart");
    $("home-confirm").classList.toggle("hidden-screen", kind !== "home");
  }
  private hideConfirms(): void {
    $("pause-confirm").classList.add("hidden-screen");
    $("home-confirm").classList.add("hidden-screen");
  }

  private unlockAudio(): void {
    this.sceneRef()?.audio.unlock();
  }

  // --------------------------------------------------------------- loading
  private onLoadProgress(percent: number): void {
    const fill = $("loading-fill");
    fill.style.width = `${percent}%`;
    if (percent >= 100) $("loading-text").textContent = "Ready!";
  }

  private onLoadFailed(missing: string[]): void {
    const err = $("loading-error");
    err.textContent = `Some game artwork failed to load (${missing.join(", ")}). Check your connection and retry.`;
    err.classList.remove("hidden-screen");
    $("btn-loading-retry").classList.remove("hidden-screen");
    $("loading-text").textContent = "Loading failed";
  }

  private onReady(): void {
    const scene = this.sceneRef();
    if (scene) scene.audio.setEnabled(this.audioEnabled);
    this.hide("screen-loading");
    if (this.rigTest) {
      this.hide("topbar");
      this.show("rigtest-hint");
      return;
    }
    this.show("topbar");
    this.refreshHomeBest();
    this.updateSoundHint();
    if (!this.storage.get().tutorialSeen) {
      this.show("screen-howto");
    }
  }

  private refreshHomeBest(): void {
    const best = this.storage.get().bestScore;
    $("home-best").textContent = best > 0 ? `★ Personal best: ${best.toLocaleString("en-IN")}` : "Personal best: — play your first game!";
  }

  // ------------------------------------------------------------ state -> UI
  private onStateChange(state: GameState): void {
    this.state = state;
    // On the home screen the overlay covers the top bar; lift it so the
    // sound/music button stays clickable there.
    $("topbar").classList.toggle("topbar-front", state === "HOME");
    this.syncMenuMusic();
    this.syncGameplayMusic();
    this.updateSoundHint();
    const scene = this.sceneRef();
    if (state === "HOME") {
      this.hide("hud");
      this.hide("screen-pause");
      this.hide("screen-gameover");
      this.hideTicker(true);
      this.hide("combo-flash");
      $("btn-pause").classList.add("hidden-screen");
      $("btn-home-top").classList.add("topbar-ghost");
      $("topbar-title").classList.add("topbar-ghost");
      if (!this.rigTest) this.show("screen-home");
      this.refreshHomeBest();
    } else if (state === "COUNTDOWN") {
      this.hide("screen-home");
      this.hide("screen-gameover");
      this.hide("screen-pause");
      this.show("hud");
      $("btn-pause").classList.add("hidden-screen");
      $("btn-home-top").classList.remove("topbar-ghost");
      $("topbar-title").classList.remove("topbar-ghost");
    } else if (state === "PLAYING") {
      this.hide("screen-home");
      this.hide("screen-pause");
      this.hide("screen-gameover");
      this.hide("screen-countdown");
      this.show("hud");
      $("btn-home-top").classList.remove("topbar-ghost");
      $("topbar-title").classList.remove("topbar-ghost");
      if (!this.rigTest) $("btn-pause").classList.remove("hidden-screen");
    } else if (state === "PAUSED") {
      this.hideConfirms();
      this.updatePauseStats();
      this.show("screen-pause");
    } else if (state === "GAME_OVER") {
      this.hide("hud");
      this.hideTicker(true);
      $("btn-pause").classList.add("hidden-screen");
      $("btn-home-top").classList.remove("topbar-ghost");
      $("topbar-title").classList.remove("topbar-ghost");
      this.show("screen-gameover");
      void scene;
    }
    // REVEAL state is retained in the machine but no longer triggered from
    // gameplay (correction pass: no in-game cards/sheets).
    if (state === "REVEAL") this.hide("screen-pause");
  }

  private onHud(hud: HudSnapshot): void {
    this.lastHud = hud;
    const s = hud.stats;
    $("hud-score").textContent = String(s.score);
    $("hud-hits").textContent = String(s.hits);
    $("hud-misses").textContent = String(s.misses);
    $("hud-escaped").textContent = String(s.escaped);
    const timeEl = $("hud-time");
    timeEl.textContent = fmtTime(hud.remainingMs);
    timeEl.parentElement?.classList.toggle("danger", hud.remainingMs <= 10_000);
    const progress = Math.max(0, Math.min(1, hud.remainingMs / hud.durationMs));
    $("hud-progress-fill").style.width = `${progress * 100}%`;
    document
      .querySelector<HTMLElement>(".hud-progress")
      ?.setAttribute("aria-valuenow", String(Math.ceil(hud.remainingMs / 1000)));
    const mult = s.streak >= 10 ? 5 : s.streak >= 6 ? 3 : s.streak >= 3 ? 2 : 1;
    $("hud-combo").textContent = `×${mult}`;
    document.querySelector(".hud-combo")?.classList.toggle("active", mult > 1);
    const acc = s.shotsFired > 0 ? (s.hits / s.shotsFired) * 100 : 0;
    $("hud-accuracy").textContent = `Shot Accuracy ${fmtAccuracy(acc)} · Shots ${s.shotsFired} · Streak ${s.streak}`;
  }

  private updatePauseStats(): void {
    if (!this.lastHud) return;
    const s = this.lastHud.stats;
    const acc = s.shotsFired > 0 ? (s.hits / s.shotsFired) * 100 : 0;
    $("pause-remaining").textContent = `${fmtTime(this.lastHud.remainingMs)} remaining`;
    $("pause-stats").textContent =
      `Score ${s.score.toLocaleString("en-IN")} · ${s.hits} hits · ${fmtAccuracy(acc)} accuracy`;
  }

  /** Short haptic pulse on hit/miss/game-over where the device supports it. */
  private haptic(pattern: number | number[]): void {
    try {
      const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
      if (typeof nav.vibrate === "function") nav.vibrate(pattern);
    } catch {
      /* unsupported — ignore */
    }
  }

  private onComboTier(multiplier: number): void {
    if (multiplier <= 1) return;
    const el = $("combo-flash");
    el.textContent = `×${multiplier} COMBO`;
    el.classList.remove("hidden-screen", "pop");
    void el.offsetWidth; // restart animation
    el.classList.add("pop");
    window.setTimeout(() => el.classList.add("hidden-screen"), 600);
  }

  // ----------------------------------------------------------------- reveal
  // Compact two-line reveal ticker only — no panel, no card, no sheet in
  // gameplay. Sequential queue preserves rapid hits without overlap.
  private tickerTimer: number | null = null;
  private tickerHideTimer: number | null = null;
  private revealQueue: PoliticalCard[] = [];
  private sessionReveals: PoliticalReveal[] = [];
  private tickerShowing = false;

  getSessionReveals(): readonly PoliticalReveal[] {
    return this.sessionReveals;
  }

  private onReveal(card: PoliticalCard): void {
    this.lastCard = card;
    this.sessionReveals.push(toPoliticalReveal(card));
    this.revealQueue.push(card);
    if (!this.tickerShowing) this.pumpRevealQueue();
  }

  private pumpRevealQueue(): void {
    if (this.state === "HOME" || this.state === "GAME_OVER") {
      this.revealQueue = [];
      this.tickerShowing = false;
      return;
    }
    const next = this.revealQueue.shift();
    if (!next) {
      this.tickerShowing = false;
      return;
    }
    this.tickerShowing = true;
    const reveal = toPoliticalReveal(next);
    const isControversy = next.type === "current_controversy";
    const kicker = $("ticker-kicker");
    const compactLabel =
      window.innerWidth < 520
        ? (isControversy ? "CONTROVERSY" : "PROMISE")
        : reveal.category;
    kicker.textContent = `${compactLabel} \u00b7 ${reveal.year} \u2014 ${reveal.title}`;
    kicker.className = isControversy ? "st-controversy" : "";
    $("ticker-text").textContent = reveal.shortGameplayText;

    const ticker = $("reveal-ticker");
    ticker.classList.remove("hidden-screen");
    ticker.classList.remove("visible");
    void ticker.offsetWidth;
    ticker.classList.add("visible");

    if (this.tickerTimer !== null) window.clearTimeout(this.tickerTimer);
    if (this.tickerHideTimer !== null) window.clearTimeout(this.tickerHideTimer);

    const dwellMs = this.revealQueue.length > 0 ? 1700 : 2800;
    this.tickerTimer = window.setTimeout(() => {
      ticker.classList.remove("visible");
      this.tickerHideTimer = window.setTimeout(() => {
        if (this.revealQueue.length > 0) {
          this.pumpRevealQueue();
        } else {
          ticker.classList.add("hidden-screen");
          this.tickerShowing = false;
        }
      }, 280);
    }, dwellMs);
  }

  private hideTicker(instant = false): void {
    if (this.tickerTimer !== null) window.clearTimeout(this.tickerTimer);
    if (this.tickerHideTimer !== null) window.clearTimeout(this.tickerHideTimer);
    if (instant) {
      this.revealQueue = [];
      this.tickerShowing = false;
    }
    const ticker = document.getElementById("reveal-ticker");
    if (!ticker) return;
    ticker.classList.remove("visible");
    if (instant) ticker.classList.add("hidden-screen");
    else this.tickerHideTimer = window.setTimeout(() => {
      ticker.classList.add("hidden-screen");
      this.tickerShowing = false;
    }, 280);
  }

  // -------------------------------------------------------- debug overlay
  private debugEnabled = false;
  private debugTimer: number | null = null;

  private setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
    const el = document.getElementById("debug-overlay");
    if (!el) return;
    el.classList.toggle("hidden-screen", !enabled);
    if (enabled) {
      this.refreshDebug();
      if (this.debugTimer === null) {
        this.debugTimer = window.setInterval(() => this.refreshDebug(), 250);
      }
    } else if (this.debugTimer !== null) {
      window.clearInterval(this.debugTimer);
      this.debugTimer = null;
    }
  }

  private refreshDebug(): void {
    if (!this.debugEnabled) return;
    const el = document.getElementById("debug-overlay");
    const scene = this.sceneRef();
    if (!el || !scene) return;
    const d = scene.getDebugStats();
    el.textContent = [
      `state=${d.state} active=${d.activeBalloons} visible=${d.visibleBalloons} queued=${d.queuedShots} busy=${d.animatorBusy}`,
      `spawnX=${d.lastSpawnX} spawnY=${d.lastSpawnY} entryY=${d.configuredEntryY} vel=(${d.balloonVx},${d.balloonVy})`,
      `bearing=${d.currentBearingDeg}° maxBearing=${d.maxBearingDeg}° targetable=${d.targetable} visMs=${d.timeFullyVisibleMs}`,
      `origin=${d.releaseOrigin} proj=${d.projectilePos} lastShot=${d.lastShotResult}`,
      `spawned=${d.spawned} inCone=${d.inCone} invalid=${d.invalidSpawns} avgZone=${d.avgZoneMs}ms avgProj=${d.avgProjMs}ms`,
      `hits=${d.hits} misses=${d.misses} escaped=${d.escaped} shots=${d.shots} streak=${d.streak}`,
    ].join("\n");
  }

  // ------------------------------------------------------------- game flow
  private selectDifficulty(d: Difficulty, persist: boolean): void {
    this.selectedDifficulty = d;
    document.querySelectorAll<HTMLButtonElement>(".diff-btn").forEach((btn) => {
      const selected = btn.dataset.difficulty === d;
      btn.classList.toggle("selected", selected);
      btn.setAttribute("aria-checked", String(selected));
    });
    if (persist) {
      this.storage.setPreferredDifficulty(d);
      this.sceneRef()?.setPreferredDifficulty(d);
      this.sceneRef()?.audio.click();
    }
  }

  private startFromHome(): void {
    if (this.state !== "HOME") return;
    if (!this.isHidden("screen-howto")) {
      this.hide("screen-howto");
      this.storage.setTutorialSeen();
    }
    this.startRun();
  }

  private startRun(): void {
    const scene = this.sceneRef();
    if (!scene) return;
    this.sessionReveals = [];
    if (this.gameplayMusic) this.gameplayMusic.currentTime = 0;
    this.hide("screen-pause");
    this.hide("screen-gameover");
    this.hideTicker(true);
    if (scene.startRun(this.selectedDifficulty)) {
      this.runCountdown(scene);
    }
  }

  private cancelCountdown(): void {
    for (const t of this.countdownTimers) window.clearTimeout(t);
    this.countdownTimers = [];
    this.hide("screen-countdown");
  }

  private runCountdown(scene: GameScene): void {
    this.cancelCountdown();
    const diff = DIFFICULTIES[this.selectedDifficulty];
    $("countdown-difficulty").textContent = `${diff.label} difficulty · ${GAME_DURATION_SECONDS} seconds`;
    this.show("screen-countdown");
    const el = $("countdown-text");
    const steps: Array<{ text: string; ms: number; beep: boolean }> = [
      { text: "GET READY!", ms: 650, beep: false },
      { text: "3", ms: 650, beep: true },
      { text: "2", ms: 650, beep: true },
      { text: "1", ms: 650, beep: true },
      { text: "GO!", ms: 460, beep: true },
    ];
    let at = 0;
    for (const step of steps) {
      this.countdownTimers.push(
        window.setTimeout(() => {
          if (this.state !== "COUNTDOWN") return;
          el.textContent = step.text;
          el.classList.remove("tick");
          void el.offsetWidth;
          el.classList.add("tick");
          if (step.beep) scene.audio.countdownBeep(step.text === "GO!");
        }, at),
      );
      at += step.ms;
    }
    this.countdownTimers.push(
      window.setTimeout(() => {
        this.hide("screen-countdown");
        scene.beginPlay();
      }, at),
    );
  }

  // -------------------------------------------------------------- game over
  private onGameOver(result: RunResult): void {
    this.lastResult = result;
    const { isNewBest } = this.storage.recordRun({
      difficulty: result.difficulty,
      score: result.score,
      accuracy: result.accuracy,
      highestCombo: result.highestCombo,
      hits: result.hits,
      misses: result.misses,
      escaped: result.escaped,
    });
    const fakeStats: SessionStats = this.statsFromResult(result);
    const diff = DIFFICULTIES[result.difficulty];
    $("results-score").textContent = result.score.toLocaleString("en-IN");
    $("results-difficulty").textContent = `Difficulty · ${diff.label} · ${diff.scoreMultiplier}× score`;
    $("results-hits").textContent = String(result.hits);
    $("results-misses").textContent = String(result.misses);
    $("results-escaped").textContent = String(result.escaped);
    $("results-accuracy").textContent = fmtAccuracy(result.accuracy);
    $("results-promises").textContent = String(result.promisesRevealed);
    $("results-controversies").textContent = String(result.controversiesRevealed);
    $("results-combo").textContent = `×${result.highestCombo}`;
    $("results-best").textContent = this.storage.get().bestScore.toLocaleString("en-IN");
    $("results-rating").textContent = performanceRating(fakeStats);
    $("results-newbest").classList.toggle("hidden-screen", !isNewBest);
    $("share-feedback").textContent = "";
    this.refreshHomeBest();
  }

  /** Rebuild a SessionStats view from a finished run (for rating/share text). */
  private statsFromResult(result: RunResult): SessionStats {
    return {
      shotsFired: result.shotsFired,
      hits: result.hits,
      misses: result.misses,
      escaped: result.escaped,
      score: result.score,
      streak: 0,
      highestCombo: result.highestCombo,
      promisesRevealed: result.promisesRevealed,
      controversiesRevealed: result.controversiesRevealed,
    };
  }

  private async shareScore(): Promise<void> {
    const result = this.lastResult;
    const feedback = $("share-feedback");
    if (!result) {
      feedback.textContent = "Finish a game first, then share your score.";
      return;
    }
    const rating = performanceRating(this.statsFromResult(result));
    const url = location.origin !== "null" && location.href.startsWith("http") ? location.href.split("#")[0] : "https://modivation.vercel.app/";
    const text =
      `I scored ${result.score.toLocaleString("en-IN")} points in Modi Promise Pop! ${rating} · ` +
      `${result.hits} hits · ${fmtAccuracy(result.accuracy)} accuracy. Can you beat my score?`;
    type SharePayload = ShareData & { files?: File[] };
    const nav = navigator as Navigator & {
      share?: (data: SharePayload) => Promise<void>;
      canShare?: (data: SharePayload) => boolean;
    };
    if (typeof nav.share === "function") {
      try {
        const card = await this.buildShareCard();
        const file = card ? new File([card], "modi-promise-pop-score.png", { type: "image/png" }) : null;
        const payload: SharePayload = { title: "Modi Promise Pop", text, url };
        if (file && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
          payload.files = [file];
        }
        await nav.share(payload);
        feedback.textContent = "Thanks for sharing!";
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        // fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      feedback.textContent = "Score copied — paste it anywhere to challenge friends!";
    } catch {
      feedback.textContent = `${text} ${url}`;
    }
  }

  /** Render the current run's share card as a PNG blob (null if encoding fails). */
  private async buildShareCard(): Promise<Blob | null> {
    if (!this.lastResult) return null;
    const rating = performanceRating(this.statsFromResult(this.lastResult));
    return canvasToBlob(renderScoreCard(this.lastResult, rating));
  }

  /** Always-available image export, including desktop browsers without file sharing. */
  private async saveScoreCard(): Promise<void> {
    const feedback = $("share-feedback");
    if (!this.lastResult) {
      feedback.textContent = "Finish a game first, then save the score card.";
      return;
    }
    const blob = await this.buildShareCard();
    if (!blob) {
      feedback.textContent = "Could not create the score card on this device.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `modi-promise-pop-${this.lastResult.score}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    feedback.textContent = "Score card saved to your downloads.";
  }

  // ------------------------------------------------------------------ stats
  private fillStats(): void {
    const s = this.storage.get();
    $("stats-best").textContent = s.bestScore.toLocaleString("en-IN");
    $("stats-best-easy").textContent = (s.bestScoreByDifficulty.easy ?? 0).toLocaleString("en-IN");
    $("stats-best-normal").textContent = (s.bestScoreByDifficulty.normal ?? 0).toLocaleString("en-IN");
    $("stats-best-hard").textContent = (s.bestScoreByDifficulty.hard ?? 0).toLocaleString("en-IN");
    $("stats-accuracy").textContent = fmtAccuracy(s.bestAccuracy);
    $("stats-combo").textContent = `×${s.highestCombo}`;
    $("stats-games").textContent = String(s.gamesPlayed);
    $("stats-hits").textContent = String(s.totalHits);
    $("stats-misses").textContent = String(s.totalMisses);
    $("stats-escaped").textContent = String(s.totalEscaped);
    $("stats-diff").textContent =
      s.preferredDifficulty[0].toUpperCase() + s.preferredDifficulty.slice(1);
  }

  // ------------------------------------------------------------------ music
  /**
   * Background song for the main menu only. Browsers only allow audible
   * playback after a user gesture, so it starts on the first tap/key press
   * on the home screen; the sound toggle (🔊 / M) turns it off/on.
   */
  private ensureMenuMusicPlaying(): void {
    if (!this.audioEnabled || document.hidden) return;
    if (!this.menuMusic || !this.menuMusic.paused) return;
    void this.menuMusic.play().catch((err: unknown) => this.onMenuMusicBlocked(err));
  }

  private syncMenuMusic(): void {
    if (!this.menuMusic) return;
    if (this.state !== "HOME") {
      this.pauseMenuMusic();
      return;
    }
    this.menuMusic.volume = 0.35;
    this.ensureMenuMusicPlaying();
  }

  private pauseMenuMusic(): void {
    if (this.menuMusic && !this.menuMusic.paused) this.menuMusic.pause();
  }

  /**
   * Gameplay bed. Runs only while PLAYING; paused on pause, reveal, game
   * over or home. play() is retried on the next tap if the browser blocked
   * it (autoplay policy).
   */
  private syncGameplayMusic(): void {
    const el = this.gameplayMusic;
    if (!el) return;
    if (!this.audioEnabled || document.hidden || this.state !== "PLAYING") {
      if (!el.paused) el.pause();
      return;
    }
    if (!el.paused) return;
    void el.play().catch(() => undefined);
  }

  /**
   * Start playback directly from a "Main menu" click. Strict mobile
   * browsers only honour play() called inside the gesture handler, not from
   * a later scene state-change callback.
   */
  private startMenuMusicFromGesture(): void {
    if (!this.audioEnabled || !this.menuMusic) return;
    this.menuMusic.volume = 0.35;
    void this.menuMusic.play().catch((err: unknown) => this.onMenuMusicBlocked(err));
  }

  private onMenuMusicBlocked(err: unknown): void {
    if (err instanceof Error && err.name === "NotAllowedError") {
      this.soundBlocked = true;
      this.updateSoundHint();
    }
  }

  /**
   * Browsers block audible autoplay until a gesture. Rather than showing a
   * sound-on icon with silence, surface a one-tap hint on the home screen.
   */
  private updateSoundHint(): void {
    const el = document.getElementById("sound-hint");
    if (!el) return;
    const show = this.state === "HOME" && this.audioEnabled && this.soundBlocked;
    el.classList.toggle("hidden-screen", !show);
  }

  // ------------------------------------------------------------------ sound
  private syncSoundButton(): void {
    const btn = $("btn-sound");
    const enabled = this.audioEnabled;
    btn.textContent = enabled ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", String(enabled));
    btn.setAttribute("aria-label", enabled ? "Mute sound" : "Unmute sound");
    const pauseBtn = $("btn-sound-pause");
    pauseBtn.textContent = enabled ? "🔊 Sound on" : "🔇 Sound off";
    pauseBtn.setAttribute("aria-pressed", String(enabled));
    pauseBtn.setAttribute("aria-label", enabled ? "Mute sound" : "Unmute sound");
  }

  private toggleSound(): void {
    const next = !this.audioEnabled;
    this.storage.setSoundEnabled(next);
    this.syncSoundButton();
    const scene = this.sceneRef();
    scene?.audio.setEnabled(next);
    if (next) {
      scene?.audio.unlock();
      scene?.audio.click();
      this.syncMenuMusic();
    } else {
      this.pauseMenuMusic();
    }
    this.syncGameplayMusic();
    this.updateSoundHint();
  }
}

export type { Phaser };
