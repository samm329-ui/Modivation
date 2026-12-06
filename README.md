# 🎈 Modi Promise Pop

**Burst the balloons. Reveal the promises.**

A free, instantly playable browser arcade game with a political-satire edge.
Rahul Gandhi stands at the bottom-left with a bow. Modi-face balloons float up
from below. **Tap a balloon** and Rahul automatically aims, draws, and fires a
guided arrow. When it pops, the balloon reveals a documented political
commitment — or a clearly labelled current controversy — with sources you can
verify. Sixty seconds. Three difficulties. Chain hits for combo multipliers.

No sign-up. No download. No backend. Open the page, press **Start**, play.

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

![Gameplay](qa-screenshots/03-gameplay.jpg)

## How to play

1. **🎈 Tap a balloon** — Rahul aims and shoots automatically.
2. **💥 Burst balloons** — each hit reveals a sourced commitment/controversy card that falls, plus a readable toast. Tap **Details** to pause the timer and read the evidence, government position, and critical assessment.
3. **🔥 Build combos** — 3 hits ×2 · 6 hits ×3 · 10 hits ×5. A miss, an escaped balloon, or 2.5 s without a hit resets the combo.
4. **⏱ Beat the clock** — 60 seconds; balloons get faster and more frequent as the countdown runs down.

| Key | Action |
| --- | --- |
| Tap / click balloon | Shoot |
| `Space` | Pause / resume |
| `Esc` | Pause / close panels |
| `R` | Restart (with confirmation from pause) |
| `M` | Mute / unmute |
| `Enter` | Start / play again |

## Difficulties

| | Easy 1× | Normal 2× | Hard 3× |
| --- | --- | --- | --- |
| Spawn interval | 1500 → 1000 ms | 1200 → 650 ms | 900 → 400 ms |
| Balloon speed | 90 → 170 px/s | 120 → 240 px/s | 160 → 320 px/s |
| Max balloons | 5 | 7 | 10 |
| Balloon size | Larger | Normal | Smaller |

Difficulty actually changes gameplay (speed, density, target size) — not just points.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

## Build & test

```bash
npm run build      # type-check + production build to dist/
npm test           # 58 Vitest unit tests (pure game logic)
npm run preview    # serve the production build on :4173
npm run test:e2e   # Playwright/Edge browser smoke test (needs preview running)
```

Browser QA screenshots from the last verified run live in `qa-screenshots/`.

## Character rig test

The layered Rahul rig can be tested standalone (move pointer to aim, click/Space to shoot):

```
http://localhost:5173/?rigtest=1
```

## Tech stack

- **Phaser 3** — rendering, input, tweens, game loop
- **TypeScript + Vite** — tooling and production build
- **HTML/CSS overlays** — home screen, HUD, pause, results, reveal sheets
- **Web Audio API** — synthesised sound effects (no audio files)
- **LocalStorage** — best score, lifetime statistics, sound preference only
- **Vercel** — static hosting (config included: `vercel.json`)

No backend, database, analytics, accounts, or external runtime services.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | Consolidated product requirements & decision log |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Mechanics, scoring, states, controls |
| [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | Code structure, systems, lifecycle, performance |
| [docs/CHARACTER_RIG.md](docs/CHARACTER_RIG.md) | Asset inventory, rig layout, calibration record, limitations |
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

Source code and documentation: MIT (see [LICENSE](LICENSE)). Character artwork
was supplied for this project — see the artwork note in LICENSE.
