# Deployment — Vercel + GitHub

The game is a static Vite SPA: no server, API, or environment variables.
`vercel.json` is committed and configures framework, build, output,
SPA rewrites, and immutable caching for `/assets/*`.

## Option A — Vercel dashboard (recommended)

1. Push this repo to GitHub (see below).
2. Vercel → **Add New Project** → import `samm329-ui/Modivation`.
3. Framework preset: **Vite** (auto-detected from `vercel.json`):
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy. Every push to `main` redeploys automatically.
5. Optional: attach a domain (e.g. `modi-promise-pop.vercel.app` is the
   default project subdomain Vercel assigns based on project name).

## Option B — Vercel CLI

```bash
npm i -g vercel
vercel --prod   # from the repo root; accept the committed vercel.json
```

## Local production check

```bash
npm install
npm run build      # tsc + vite build → dist/
npm run preview    # http://localhost:4173
npm run test:e2e   # optional browser smoke test against the preview
```

## GitHub repository setup (already prepared in this folder)

```bash
git init
git add -A
git commit -m "feat: Modi Promise Pop MVP — Phaser satire arcade game"
git branch -M main
git remote add origin https://github.com/samm329-ui/Modivation.git
git push -u origin main
```

Notes:

- `.gitignore` excludes `node_modules/`, `dist/`, logs, QA scratch output,
  and the local `Images/` source-artwork folder (processed runtime assets in
  `public/assets/` **are** committed).
- Selected compressed QA screenshots (`qa-screenshots/*.jpg`) are committed as
  evidence; raw PNGs from `npm run test:e2e` are gitignored and regenerated
  on demand.

## Post-deploy checklist

- [ ] Open the production URL on desktop + phone; confirm no console errors.
- [ ] Play one full 60 s game; confirm scorecard + Play Again + Share.
- [ ] Confirm reveal Details sheet pauses/resumes and source links open.
- [ ] Confirm assets load over HTTPS (no mixed content).
