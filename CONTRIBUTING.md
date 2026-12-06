# Contributing to Modi Promise Pop

Thanks for helping make a small satirical game precise, balanced, and fair.

## Ground rules

1. **Keep it simple.** This is a 60-second arcade game. No backend, accounts,
   analytics, ads, or new frameworks without discussion (open an issue first).
2. **Evidence before claims.** Political content follows
   [docs/POLITICAL_CONTENT_POLICY.md](docs/POLITICAL_CONTENT_POLICY.md): every
   card needs an identifiable original source, a date, both-sides attribution
   where delivery is disputed, and `reviewStatus: "verified"` before it can
   appear in game. Never invent quotations, figures, or dates.
3. **Every change gets tests.** Pure logic (scoring, difficulty, IK, content
   selection, states, storage) belongs in testable modules under
   `src/game/systems/` with Vitest coverage.
4. **Visual changes get screenshots.** Character/balloon/layout changes should
   include before/after screenshots and, where relevant, rig-test captures
   (`?rigtest=1`).

## Development

```bash
npm install
npm run dev        # dev server
npm test           # unit tests — must pass
npm run build      # type-check + production build — must pass
```

Browser smoke test (Edge/Chrome via playwright-core):

```bash
npm run build
npm run preview    # terminal 1, port 4173
npm run test:e2e   # terminal 2
```

Rig capture/verification harnesses (need the preview running):
`scripts/rig-stability.mjs` (100-shot stability + shot log),
`scripts/aim-check.mjs` (aim extremes + DRAW/RELEASE frames),
`scripts/_verify_hands.mjs` (draw-hand pose checks).

CI (`.github/workflows/ci.yml`) runs type-check, tests and the production
build on every push/PR to `main` — keep them green.

## Pull requests

- Keep PRs focused; describe what changed and how you verified it.
- Update docs when behaviour, balance, content, or architecture changes
  (esp. `docs/GAME_DESIGN.md`, `docs/POLITICAL_CONTENT_POLICY.md`,
  `docs/IMPLEMENTATION_REPORT.md`, and `CHANGELOG.md` under `[Unreleased]`).
- For artwork changes, preserve the original proportions — do not stretch
  parts non-uniformly. The runtime character is the unified 1313×1198
  illustration (`public/assets/rahul-unified/`, anchors in its
  `manifest.json`); see `docs/CHARACTER_RIG.md` and
  `docs/ASSET_AND_RIG_AUDIT.md`. Shooting physics lives in
  `src/game/systems/Ballistic.ts` — pure, Phaser-free and unit tested.

## Reporting content errors

If a reveal card looks wrong or outdated, open a **Content correction** issue
with a source link. Cards under dispute are re-verified before republication;
unverifiable cards are withheld (set `reviewStatus` to `draft`/`expired`).
