# 🎈 Modi Promise Pop

[![CI](https://github.com/samm329-ui/Modivation/actions/workflows/ci.yml/badge.svg)](https://github.com/samm329-ui/Modivation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Phaser 3](https://img.shields.io/badge/Phaser-3.x-blueviolet)](https://phaser.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Vitest-71%20tests-brightgreen)](tests/)

**Burst the balloons. Reveal the promises.**

A free, instantly playable browser arcade game with a political-satire edge.
Rahul Gandhi kneels at the bottom-left with his bow drawn. Modi-face balloons
drift up over the Parliament lawn. **Tap or click anywhere** — he looses a real
ballistic arrow (gravity and all) toward that point. Hit a balloon and it pops
to reveal a documented political commitment — or a clearly labelled current
controversy — with sources you can verify. Miss, and the shot is simply gone:
there is no homing. Sixty seconds. Three difficulties. Chain hits for combo
multipliers.

No sign-up. No download. No backend. Open the page, press **Start**, play.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/samm329-ui/Modivation)

> **Unofficial political parody.** Modi Promise Pop is a work of satire and
> civic commentary created for humour. It is **not affiliated with, endorsed
> by, or connected to** any political party, government body, or the public
> figures depicted. The game comments only on **public political commitments,
> slogans, schemes, and documented public controversies** made in a public
> capacity. It makes **no comment on anyone's personal or private life** and is
> not intended to defame any person. Balloon-popping here is cartoon slapstick
> — entirely fictional, with no real-world harm implied or encouraged.
> Every reveal carries its original source and a delivery-status assessment;
> assessments can be disputed, and corrections are welcome (see
> [docs/POLITICAL_CONTENT_POLICY.md](docs/POLITICAL_CONTENT_POLICY.md)).

![Modi Promise Pop gameplay — tap anywhere to fire, pop balloons, and read the sourced reveal ticker](docs/images/gameplay.png)

## How to play

1. **🎈 Tap / click anywhere in the play area** — Rahul fires a ballistic arrow
   toward that point (clamped to the 0–45° elevation envelope). You don't need to tap
   the balloon itself, and balloons move: **lead your targets**. Empty-sky taps
   count as shots — and misses.
2. **💥 Burst balloons** — each hit reveals a sourced commitment/controversy
   card in the compact ticker under the HUD. Full sources, both-sides
   assessments and delivery status live on the in-game **About & Sources**
   screen.
3. **🔥 Build combos** — 3-hit streak ×2 · 6 hits ×3 · 10 hits ×5. A miss or
   2.5 s without a hit resets the streak; escaped balloons are counted
   separately.
4. **⏱ Beat the clock** — 60 seconds; balloons get faster and more frequent
   as the countdown runs down.

| Key | Action |
| --- | --- |
| Tap / click anywhere | Shoot toward that point |
| `Space` | Pause / resume |
| `Esc` | Pause / close panels |
| `R` | Restart (with confirmation from pause) |
| `M` | Mute / unmute |
| `Enter` | Start / play again |
| `` ` `` | Debug overlay (developer) |

## Difficulties

| | Easy 1× | Normal 2× | Hard 3× |
| --- | --- | --- | --- |
| Spawn interval | 2400 → 1300 ms | 2000 → 950 ms | 1600 → 700 ms |
| Balloon speed | 65 → 150 px/s | 85 → 210 px/s | 110 → 280 px/s |
| Max balloons | 5 | 6 | 8 |
| Balloon size | Larger (×1.18) | Normal (×1.0) | Smaller (×0.86) |
| Group spawns (after 35 s) | — | 10% | 18% |

Difficulty actually changes gameplay (speed, density, target size, group
spawns) and multiplies every hit's score (1× / 2× / 3×).

## Features

- **Tap-anywhere ballistic shooting** — fixed 1/120 s physics steps, gravity,
  velocity solved from bow to aim point, swept-segment collision against every
  live balloon. No homing, no target locking: misses happen, and moving
  balloons must be led.
- **Unified character rig** — the approved archer illustration is preserved
  whole (no sliced limbs, no duplicated body parts). A single dynamic
  bowstring runs through the exact bow nock tips to the drawing hand, and one
  authoritative arrow travels READY → DRAW → RELEASE → FLIGHT → RECOVER.
  Subtle breathing and draw-brace keep the pose cohesive with zero drift over
  100+ shots. Try it standalone with `?rigtest=1`.
- **Fair balloon flight** — lane-based spawns from below/right with randomised
  velocities, steered to stay inside the 0–45° shooting envelope for a guaranteed reaction
  window, with minimum separation and bow distance enforced at spawn.
- **Sourced reveals** — 21 verified cards separating manifesto commitments
  from clearly labelled current controversies, each with its original source,
  date, delivery status (*unfulfilled / in progress / partially delivered /
  implemented / disputed*) and both government and critical assessments where
  delivery is contested. Unverified items are withheld from the deck.
- **60-second arcade loop** — score, hits/misses/escaped, accuracy, streak and
  combo HUD, end-of-round ratings, personal bests (overall and per difficulty)
  and lifetime statistics — all stored locally on your device.
- **Shareable results** — Web Share with a generated score-card image where the
  device supports it, clipboard fallback, and a PNG score card you can always
  save from the results screen.
- **Instant on any device** — mouse, touch and keyboard; responsive
  phone-to-desktop layouts; synthesised Web Audio sound effects (no audio
  files); deterministic seeded spawns for fair, repeatable runs.
- **No backend, accounts, analytics or ads.** Static hosting only.

## The archer artwork

The character is built from the original approved illustration below
(1313×1198). The runtime assets derived from it — the unified character, the
straightened arrow and the foreground pinching-fingers overlay — live in
[`public/assets/rahul-unified/`](public/assets/rahul-unified/manifest.json)
with exact design-pixel anchors recorded in the manifest.

![Original approved archer illustration](docs/images/rahul-archer-pose.png)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

## Build & test

```bash
npm run build      # type-check + production build to dist/
npm test           # 71 Vitest unit tests (pure game logic)
npm run preview    # serve the production build on :4173
npm run test:e2e   # Playwright/Edge browser smoke test (needs preview running)
```

Browser QA screenshots from the last verified run live in `qa-screenshots/`;
rig capture harnesses are in `scripts/` (`rig-stability.mjs`, `aim-check.mjs`,
`_verify_hands.mjs`).

## Character rig test

Aim with the pointer and click/`Space` to shoot, standalone:

```
http://localhost:5173/?rigtest=1
```

## Tech stack

- **Phaser 3** — rendering, input, tweens, game loop
- **TypeScript + Vite** — tooling and production build
- **HTML/CSS overlays** — home screen, HUD, pause, results, stats, sources
- **Web Audio API** — synthesised sound effects (no audio files)
- **LocalStorage** — best score, lifetime statistics, sound preference only
- **Vercel** — static hosting (config included: `vercel.json`)

No backend, database, analytics, accounts, or external runtime services.

## Project structure

```
src/
  main.ts                  entry point (single Phaser instance)
  data/                    political promise/controversy cards + sources
  ui/                      DOM app controller (screens, HUD, dialogs)
  game/
    scenes/                BootScene, GameScene
    character/             unified rig, bow controller, animator, layout
    balloons/              lane-based balloon manager
    projectiles/           ballistic arrow manager (fixed-step CCD)
    systems/               Ballistic, ConeGeometry, ArmIK, Difficulty,
                           Score, GameState, SeededRandom, Storage, Audio
tests/                     Vitest suites for the pure game logic
scripts/                   e2e smoke test + rig capture harnesses
docs/                      design, rig audits, QA and deployment docs
public/assets/             runtime sprites (unified character, balloons, bg)
```

## Documentation

| Document | Contents |
| --- | --- |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [docs/PRD.md](docs/PRD.md) | Consolidated product requirements & decision log |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Mechanics, scoring, states, controls |
| [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | Code structure, systems, lifecycle, performance |
| [docs/CHARACTER_RIG.md](docs/CHARACTER_RIG.md) | Asset inventory, rig layout, calibration record, limitations |
| [docs/ASSET_AND_RIG_AUDIT.md](docs/ASSET_AND_RIG_AUDIT.md) | Asset audit & unified-rig reconstruction report |
| [docs/RIG_AUDIT.md](docs/RIG_AUDIT.md) | Rig code/asset audit and architecture decisions |
| [docs/DEFECT_REPORT.md](docs/DEFECT_REPORT.md) | Frame-by-frame defect investigation, root causes & fixes |
| [docs/POLITICAL_CONTENT_POLICY.md](docs/POLITICAL_CONTENT_POLICY.md) | Editorial rules, verification workflow, card inventory, corrections |
| [docs/QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md) | Test checklists, results, defect watchlist, release gates |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel + GitHub deployment |
| [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) | What was built, files, verification evidence, remaining work |

Also see [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

## Privacy

No accounts, no tracking cookies, no analytics. The game stores only your
best score, lifetime statistics, preferred difficulty, sound preference, and
whether you've seen the tutorial — in your own browser's LocalStorage.

## License

Source code and documentation: MIT (see [LICENSE](LICENSE)). Character and
balloon artwork was supplied for this project and is **not** MIT-licensed for
extraction as a standalone asset pack — see the artwork note in LICENSE.
Third-party libraries (Phaser, Vite, Vitest, TypeScript) remain under their
own MIT licenses.

---

🎈 **Burst the balloons. Reveal the promises.** — if you play it, star it ⭐
and share your best score!
