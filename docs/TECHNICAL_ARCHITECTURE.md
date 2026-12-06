# Modi Promise Pop — Technical Architecture

## Stack

Vite + TypeScript · Phaser 3 (only runtime dependency) · DOM/CSS UI layer ·
Web Audio API · LocalStorage · Vercel static hosting.

## Layering

```
index.html (DOM screens/HUD/sheets)
   ▲  SceneHooks callbacks          │  public methods
   │                                ▼
src/ui/AppController.ts  ──▶  src/game/scenes/GameScene.ts  (coordinator)
   storage, audio enable,        │  state machine, game clock, spawning,
   countdown, share, keyboard    │  shooting orchestration
                                 ├─ character/ RahulRig + RahulAnimator + BowController
                                 ├─ balloons/ BalloonManager
                                 ├─ projectiles/ ArrowManager
                                 ├─ effects/ Effects (burst, cards, popups)
                                 └─ systems/ (pure, unit-tested)
                                      ScoreManager · DifficultyManager ·
                                      PoliticalContentManager · GameStateMachine ·
                                      ArmIK · SeededRandom · AudioManager · Storage
src/data/political-content.ts  (the only political content in the repo)
src/game/config/GameConfig.ts  (every tunable)
```

- **DOM ↔ Phaser** communicate through `SceneHooks` (`src/game/GameBridge.ts`)
  plus a narrow scene API (`startRun/beginPlay/pauseGame/resumeGame/
  openReveal/closeReveal/goHome`). Phaser never touches the DOM (except the
  canvas parent); the controller never touches entities.
- **Pure systems** have no Phaser/DOM imports and are fully unit-tested
  (58 Vitest tests). Scene/manager code orchestrates; it does not re-implement
  scoring, difficulty maths, IK, or content selection.
- **One Phaser instance** for the whole session; replay resets entities
  instead of recreating the game (no duplicate-instance leaks).

## Source layout

```
src/
  main.ts                  entry: storage-backed controller + single Phaser.Game
  style.css                all DOM UI styling (mobile-first)
  ui/AppController.ts      screens, HUD, countdown, sheets, share, keys, visibility
  data/political-content.ts  PoliticalCard dataset + editorial helpers
  game/
    hooks.ts               pre-boot hand-off (hooks/flags set before auto-start)
    GameBridge.ts          SceneHooks types
    config/GameConfig.ts   difficulties, combo tiers, storage keys
    scenes/BootScene.ts    asset preload + progress + fallback balloon
        GameScene.ts       coordinator (see above)
    character/CharacterLayout.ts  calibrated rig coordinates
             RahulRig.ts       layered assembly, resize layout, idle/recoil
             RahulAnimator.ts  READY/DRAW/RELEASE/RECOVER + shot queue
             BowController.ts  bow sprite + procedural flexing string + nocked arrow
    balloons/BalloonManager.ts    spawn/move/escape/target reservation
    projectiles/ArrowManager.ts   pooled homing arrows, swept collision
    effects/Effects.ts            burst shards/ring, score popups, falling cards
    systems/*.ts                  pure logic (listed above)
tests/                     Vitest suites mirroring src/game/systems
scripts/e2e-smoke.mjs      Playwright-core browser smoke + stress test
public/assets/             processed runtime art (see CHARACTER_RIG.md)
docs/                      this documentation set
```

## Key implementation notes

- **Clock:** `elapsedMs` accumulates capped update deltas only in PLAYING.
  PAUSED/REVEAL call `scene.pause()`, freezing update+tweens together, so
  countdown, combo expiry, spawn progression all share one frozen clock.
- **Movement:** everything is `speed * dt` (dt capped at 50–100 ms); balloon
  bob/sway/rotation are pure functions of age (no per-frame accumulation).
- **Collision:** arrows test segment(prev→cur) vs balloon body circle each
  frame (`segmentPointDistance`), preventing tunnelling at low FPS.
- **Idempotency:** `BalloonManager.beginDestroy` is the single gate — first
  caller wins, every later hit/miss path sees `destroyed` and awards nothing.
  `shotsFired` increments only when an arrow actually leaves the bow.
- **Pooling:** arrow images (pool of inactive), shard/ring/card objects are
  created per burst but capped and destroyed on completion; balloons ≤10,
  arrows ≤4 in flight. No per-frame allocations in hot loops beyond small
  vector temporaries in the rig aim calculations.
- **Assets:** BootScene preloads with a progress bar; critical failures
  (character/background) block with a retry UI, while a failed balloon falls
  back to a procedural texture so targets never break.
- **Scaling:** Phaser `Scale.RESIZE` to the 100dvh container; background is
  cover-fit; rig scale derives from viewport (never stretches parts
  non-uniformly); HUD uses safe-area insets.
- **Audio:** one lazily-created `AudioContext` (unlocked on first gesture),
  synthesised oscillators/noise; respects persisted mute; try/catch everywhere.
- **Storage:** `GameStorage` wraps LocalStorage probe + try/catch; corrupt
  values fall back to defaults; `null` store (blocked storage) still runs.

## Performance budget (measured build)

| Payload | Size |
| --- | --- |
| JS (production, Phaser included) | 1.56 MB raw · 364 KB gzip |
| CSS | 12 KB |
| Rahul parts (11 PNGs) | ~1.0 MB |
| Balloon (WebP) + background (JPG) | ~220 KB |
| **Initial experience** | well under the ~3 MB target (assets lazy-cached by Vercel headers) |

Targets: 60 FPS on modern mid-range phones; entity caps above; no network
calls during gameplay; graceful particle reduction under reduced-motion.
