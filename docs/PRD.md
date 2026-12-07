# Modi Promise Pop — Product Requirements Document (consolidated)

**Version 1.0 · MVP · Browser-based arcade game**

This document consolidates the original PRD, the extended game-design
specification, the QA specification, and every decision made during
implementation — so nothing is lost between documents. Where sources
conflicted, the latest extended/QA specification wins (recorded in the
Decision Log, §15).

---

## 1. Product overview

Modi Promise Pop is a lightweight, browser-based **political satire** arcade
game. Rahul Gandhi stands at the bottom-left with a bow. Balloons carrying a
cartoon caricature of Narendra Modi float up from below. The player taps a
balloon; Rahul automatically aims, draws, and fires a guided arrow. On a hit
the balloon bursts, a promise/controversy card falls, a readable reveal toast
appears, and the score increases. Sessions last **60 seconds**.

The game begins within seconds of loading: no registration, account, download,
wallet, tutorial gate, or permissions. It works on mobile browsers and desktop.

**Nature & boundaries of the satire (non-negotiable):**

- The game is unofficial parody; it is not affiliated with any political
  party, government body, or public figure.
- It comments only on public political commitments, slogans, schemes, and
  documented public controversies made in a public capacity.
- It makes **no comment on anyone's personal or private life** and is not
  intended to defame any person. Balloon-popping is cartoon slapstick with no
  real-world harm implied or encouraged.
- Political content is manually curated, sourced, and status-differentiated
  (see POLITICAL_CONTENT_POLICY.md). AI-generated political claims are never
  published unverified.

## 2. Reference & originality

Interaction simplicity is inspired by *Punch Gambhir* (start screen, timer,
score, combo, sound toggle, game-over, replay, share). No source code,
artwork, branding, or implementation was copied; all artwork processing and
code in this repo is original work for this project.

## 3. Platforms & distribution

- Chrome, Edge, Firefox, Safari; Android Chrome; iOS Safari.
- Mobile portrait is the primary layout; desktop landscape adapts the same
  mechanics. No forced rotation.
- Public static URL (Vercel). Anyone with the link can play instantly.

## 4. User journey

Open site → home screen (title, Rahul, decorative balloons, Start) → optional
difficulty selection → 3-2-1-GO countdown → 60 s of play → results scorecard →
Play Again / Share / Menu. First visit shows the "How to play" overlay once;
it can be reopened from the menu.

## 5. Screens

### 5.1 Home
Title **MODI PROMISE POP**, tagline *"Burst the balloons. Reveal the promises."*,
instruction *"Tap the balloons. Rahul will do the rest!"*, difficulty selector
(Easy 1× / Normal 2× / Hard 3×), big Start button, How to play / My statistics /
About & sources links, personal best, sound toggle, satire disclaimer.

### 5.2 Gameplay HUD
Score · Hits · Misses · Escaped (primary row); timer mm:ss / 01:00 + progress
bar; Combo multiplier; secondary accuracy line (accuracy % · shots · streak).
Pause and sound buttons in the top bar. HUD is DOM (crisp text, safe-area aware).

### 5.3 Reveal presentation (two-stage)
1. **Quick reveal (no interruption):** falling card at the burst point + a
   two-line toast: kicker (`PROMISE REVEALED` or `CURRENT CONTROVERSY`),
   title, one-line neutral summary, source name, status pill, **Details** button.
   The toast is click-through except Details, so it never blocks balloon taps.
2. **Detail sheet (pauses the AUTHORitative clock):** original commitment,
   timeline evidence, government position and critical assessment where
   applicable, evidence summary, last-verified date, link to the original
   source, and **Continue playing**. Opening it is deliberate; the short
   animation never interrupts play.

### 5.4 Pause
Overlay with remaining time, Resume, Restart (with confirmation), Main menu.
Auto-pauses on tab hide.

### 5.5 Game over
Final score, NEW PERSONAL BEST badge when beaten, hits / misses / escaped /
accuracy, promises revealed, controversies revealed, highest combo, best
score, performance rating, Play Again, Share Score (Web Share API → clipboard
fallback), Main menu.

### 5.6 About & sources
Satire nature, boundaries, how reveals work, correction channel, privacy.

## 6. Characters & art direction

- **Rahul** — layered 2D rig (Option B) assembled from the supplied transparent
  PNG cutouts: head, torso (vest/kurta), sleeves, forearm-hands, kneeling
  lower body, quiver + spare arrows, bow, bowstring (procedural), arrow. Four
  animation states: READY → DRAW → RELEASE → RECOVER, with a shot queue.
  See CHARACTER_RIG.md.
- **Modi balloon** — one cleaned sprite (orange balloon + caricature face +
  string) reused for every instance; large tap targets; visible "targeted"
  state (gold tint + pulse).
- Bright cartoon style, clean Parliament-meadow background, no photorealism,
  no heavy effects, no shaking screens.
- All runtime assets are local files under `public/assets/` (processed from
  the supplied originals in `Images/`, which stays out of git).

## 7. Core mechanics

- **Duration:** 60 s from GO. At zero: spawning stops, input stops, projectiles
  clear, results show. Nothing keeps running under the results screen.
- **Spawning:** from below the bottom edge within a safe zone (never under
  Rahul, never behind the HUD, always inside the reachable forward area),
  rising with drift + bob + slight rotation. Max simultaneous per difficulty.
- **Interaction:** tap/click a balloon → reserve it (one arrow max) → Rahul
  aims (clamped forward cone) → draws → releases guided arrow → swept
  collision → burst exactly once. Rapid taps queue up to 4 arrows; balloons
  beyond capacity ignore taps until a slot frees. Empty-space taps fire
  nothing and record nothing.
- **Arrows:** visible travel (~750–1150 px/s scaled), smooth steering with a
  capped turn rate (no teleporting, no snap turns), swept segment collision
  (no tunnelling), 1.8 s lifetime, pooled sprites.
- **Burst:** compress (~60 ms) → expand/fade (~90 ms) + ring + 11 shards,
  falling promise card (rise impulse, gravity 650 px/s², slight rotation,
  ~1.7 s life), floating `+N` popup. Reduced-motion disables shards/rotation.
- **Escape:** balloon exits top → recorded once, combo resets, no points lost.

## 8. Scoring, combos, statistics

- Base hit **10**. Streak multipliers: 3 hits → ×2, 6 → ×3, 10 → ×5, applied
  to the hit that reaches the tier.
- Combo resets on: missed shot, escaped balloon, or 2.5 s without a hit.
- **Miss** = a fired arrow that fails to hit its (still-live or vanished)
  target. **Escaped** ≠ miss. Accuracy = hits ÷ shots fired × 100 (0 shots → 0%).
- Ratings: Beginner <40% · Balloon Hunter 40–59% · Skilled Archer 60–74% ·
  Expert Archer 75–89% · Master Sharpshooter 90%+ (Master/Expert require
  minimum shot volume so a 1-shot 100% cannot top the table).
- Best score/accuracy/combo + lifetime totals persist in LocalStorage
  (device-local; no leaderboard in MVP).

## 9. Difficulty & intensity

Three difficulties (real gameplay differences, see README table). Within a
run, spawn interval and balloon speed interpolate with eased (p²) progress
through five stages: Opening 0–10 s, Build-up 10–20 s, Acceleration 20–35 s,
Pressure 35–50 s, Final rush 50–60 s. Controlled paired spawns after 35 s on
Normal/Hard. Config is centralised in `src/game/config/GameConfig.ts`.

## 10. Political content system (summary)

Every hit reveals one curated card assigned at spawn. Commitments and current
controversies are separate pools (~80/20 weighted), no repeats per session
until a pool is exhausted. Cards carry: original commitment, source + year,
deadline (if any), delivery status, timeline evidence, government position,
critical assessment, last-verified date, review-by date, review status.
Only `verified` and unexpired cards publish. Full rules:
POLITICAL_CONTENT_POLICY.md.

## 11. Sound

Synthesised Web Audio SFX only: shoot, pop, miss, combo chime, UI click,
countdown beeps, game-over sting. No music, no autoplay before first gesture,
toggle persisted, failures silent.

## 12. Responsive & input

Phaser RESIZE scaling; layout recomputed on resize/rotate without restart.
Pointer input unified for touch+mouse; enlarged balloon hit circles; no page
scroll/zoom during play (`touch-action:none`, `overscroll-behavior:none`,
100dvh + safe-area insets). Keyboard: Space pause/resume, Esc, R restart
(confirm in pause), M mute, Enter start/again. Reduced-motion respected.

## 13. States & lifecycle

`HOME → COUNTDOWN → PLAYING ⇄ PAUSED / REVEAL → GAME_OVER → (COUNTDOWN | HOME)`
enforced by a tested state machine; one authoritative game clock accumulated
from update deltas (pausing tab = frozen clock). Scene paused for PAUSED and
REVEAL. Replay reuses the single Phaser instance and resets every counter,
entity, timer, and effect. See GAME_DESIGN.md §States.

## 14. Privacy, security, performance, out-of-scope

- **Privacy/security:** no backend/DB/accounts/analytics/ads/cookies/secrets.
  LocalStorage only (`modiPromisePop.*` keys). Phaser is the only runtime
  dependency.
- **Performance targets:** 60 FPS on modern mid-range devices; ≤7 (10 hard)
  balloons; ≤4 arrows; pooled arrows/particles; delta-time movement;
  initial payload ≈ JS gzip 365 KB + ~1.2 MB processed assets.
- **Explicitly out of scope (MVP):** login, profiles, leaderboard, multiplayer,
  chat, backend, database, social auth, ads, payments, IAP, character/level
  selection, 3D, manual aiming, inventory, achievements system, PWA install,
  live news API, AI-generated political claims.

## 15. Decision log (conflicts resolved during design)

| # | Conflict | Decision |
| --- | --- | --- |
| D1 | Escape/combo interaction | **Revised in correction pass:** escape is recorded separately and does **not** reset the streak (only a missed shot or 2.5 s inactivity does) — the player never fired at an escaped balloon. No points are ever deducted. |
| D2 | Notification presentation | **Revised in correction pass:** all cards/panels/sheets removed from gameplay. Reveals are a compact 1–2 line text ticker under the HUD (no box, pointer-events none, ~3 s). Full sourced explanations live on the About & Sources page content model. |
| D3 | Arm posing vs artwork limits | **Reconstruction pass:** fragment-composite rig replaced by layers cut from the single base illustration along anatomical seams; both arms are two-segment IK chains on true shoulder/elbow/wrist pivots; bowstring hand-derived while drawn. Overlay-validated at 99.89% pixel coverage vs the original. Documented in CHARACTER_RIG.md. |
| D4 | Balloons "above Rahul" vs QA aiming-cone tests (never above/behind head) | Spawn zone is entirely forward/right of the bow tip; aim cone clamped to 0–45° elevation above horizontal (screen angle −45°…0°). |
| D5 | December 2026 delimitation controversy drafted from secondary assertions | **Withheld as `draft`** — must be re-verified against official legislative records before publication (editorial policy). |
| D6 | "2 crore jobs/year (2014)" card as commonly stated | Corrected: the figure is **not in the 2014 manifesto**; card says so explicitly. |
| D7 | Doubling farm income attributed to 2014 manifesto | Corrected: announced **2016**, target 2022; card keeps sources distinct. |
| D8 | Bonus/fast balloon variants | Deferred post-MVP (normal balloons only in v1). |
| D9 | Downloadable share-card image | Deferred; Web Share + clipboard copy shipped. |
