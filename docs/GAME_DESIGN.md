# Modi Promise Pop — Game Design

Companion to PRD.md. Constants live in `src/game/config/GameConfig.ts`.

## Session flow

```
HOME ──Start──▶ COUNTDOWN (GET READY / 3 / 2 / 1 / GO!, ~3.2 s, no spawns)
     ──▶ PLAYING (60 s) ──time out──▶ GAME_OVER ──Play Again──▶ COUNTDOWN
                    ▲   │
                    │   ├─ PAUSED (Space / ❚❚ / tab hidden) → Resume / Restart* / Menu
                    │   └─ REVEAL (Details button) → Continue playing
                    └────────────── resume ──────────────┘
     *Restart from pause asks for confirmation first.
```

## Shooting pipeline (per tap)

1. Pointer hits a balloon's circle hit-area (Phaser interactive).
2. Guards: state must be PLAYING; balloon live; not already targeted;
   `arrowsInFlight + queuedShots < 4`. Guards fail → tap ignored (no miss recorded).
3. Balloon reserved (`targeted = true`, gold tint + pulse) and a shot is
   queued to `RahulAnimator`.
4. Animator (DRAW ~150 ms): aim group rotates to the clamped target angle
   (110 ms), draw arm translates back, bowstring centre pulls back.
5. RELEASE: nocked arrow hides, sound plays, independent arrow spawns at the
   bow release point (`score.registerShotFired()` happens here, once).
6. Arrow homes with max turn rate 6.5 rad/s at 750–1150 px/s (scaled),
   rotation = velocity direction. Swept segment-vs-circle test each frame.
7. Hit → idempotent destruction (see below). Timeout/off-screen/target gone →
   **miss** recorded once, combo resets.
8. RECOVER: string snaps, recoil, pose returns to READY; next queued shot pumps.

Duplicate taps on a targeted balloon are ignored before step 2 completes.
An arrow whose balloon escaped first keeps flying straight and counts as a
**miss** when it times out/leaves — while the escape is counted separately
when the balloon leaves. Empty-space taps never fire and never count.

## Balloons

- **Cone-constrained (correction pass):** spawns are validated against the
  0–45° shooting envelope from the bow release point (`ConeGeometry.ts`):
  in front of Rahul, below the HUD strip (body included), ≥ viewport-scaled
  minimum distance, separated from other balloons, guaranteed 3–6 s transit.
- Travel is parametric on an arc inside the cone (θ decreasing toward the
  cone top while distance grows) with a gentle perpendicular bob — pure
  functions of age + delta time (frame-rate independent). Escape = leaving
  the cone/right/bottom edge after the full transit window.
- Each balloon carries a pre-assigned political card (assigned at spawn, so a
  balloon can never reveal a different card later).
- Escape at y < −120 (or equivalent): removed, `escaped +1`, combo reset.

Balloon variants (fast/bonus) are **post-MVP** by decision D8.

## Burst & reveal sequence

`hit → beginDestroy (idempotent) → compress 60 ms → expand+fade 90 ms +
ring + 11 shards (≤440 ms) → falling card (vy₀ −180, g 650, rot ±0.45 rad/s,
1.7 s) → score popup (+N, COMBO ×k) → toast`. Score is registered exactly
once at destruction start, after the idempotency guard.

## Scoring

| Streak (consecutive hits) | Multiplier | Award |
| --- | --- | --- |
| 1–2 | ×1 | 10 |
| 3–5 | ×2 | 20 |
| 6–9 | ×3 | 30 |
| 10+ | ×5 | 50 |

Multiplier is computed *after* incrementing the streak, so the 3rd hit itself
awards 20. Resets: missed shot, or 2.5 s since last hit (game-time based).
**Escapes do not reset the streak** (correction pass — the player never fired
at an escaped balloon; they are counted separately). No negative points anywhere.

Statistics kept independently: `shotsFired, hits, misses, escaped, score,
streak, highestCombo, promisesRevealed, controversiesRevealed`.
Accuracy = hits/shotsFired (0 shots → 0%).

Ratings: **Beginner** <40% · **Balloon Hunter** 40–59% · **Skilled Archer**
60–74% (≥8 shots) · **Expert Archer** 75–89% (≥10 shots) · **Master
Sharpshooter** 90%+ (≥15 shots).

## Difficulty & intensity

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Spawn interval (start → end) | 1500 → 1000 ms | 1200 → 650 ms | 900 → 400 ms |
| Speed (start → end) | 90 → 170 | 120 → 240 | 160 → 320 px/s |
| Max active | 5 | 7 | 10 |
| Balloon scale | ×1.18 | ×1.0 | ×0.86 |
| Paired spawns (35 s+) | — | 12% | 22% |

Interpolation uses eased progress `p²` where `p = elapsed/60`, so pressure
builds gradually. Stages for pacing/debug: Opening 0–10 s, Build-up 10–20 s,
Acceleration 20–35 s, Pressure 35–50 s, Final rush 50–60 s. The active-balloon
cap is never exceeded (spawns deferred at cap).

## State machine

`HOME, COUNTDOWN, PLAYING, PAUSED, REVEAL, GAME_OVER` — transitions validated
in `GameStateMachine` (unit-tested, incl. illegal jumps HOME→PLAYING and
PLAYING→COUNTDOWN). PAUSED/REVEAL freeze the Phaser scene (update + tweens),
so the single game clock (accumulated deltas) cannot drift. Tab-hidden
during PLAYING auto-pauses; during COUNTDOWN it aborts home. Game-over fires
exactly once; late arrow hits after time-up award nothing because projectiles
are cleared at finish and hits re-check `isPlaying`.

## Controls

Touch/mouse tap (primary). Keyboard: `Space` pause/resume, `Esc`
pause/close, `R` restart (confirm in pause; immediate on results), `M` mute,
`Enter` start/again/close-reveal. All buttons ≥44 px, focus-visible outlines,
ARIA labels, `prefers-reduced-motion` disables shards/card rotation/screen FX.

## Rig test mode (`?rigtest=1`)

Standalone character test: the bow continuously aims at a pointer-following
balloon target (clamped cone); click/Space fires homing arrows at it. Used to
verify READY/DRAW/RELEASE/RECOVER, aiming limits, and rapid-fire queueing
without game systems interfering. Exit via the on-screen link.
