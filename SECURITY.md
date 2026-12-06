# Security policy

## Scope

Modi Promise Pop is a fully client-side static game: no backend, database,
accounts, API keys, or secrets. The main security considerations are:

- Dependencies (Phaser, Vite, Vitest) kept current.
- No user input is sent anywhere; LocalStorage holds only game statistics.
- External links in reveal cards open original sources in a new tab
  (`rel="noopener noreferrer"`).

## Reporting a vulnerability

Please report security issues privately via GitHub's **Report a vulnerability**
(Private Vulnerability Reporting) on the repository, or open a minimal issue
asking a maintainer to contact you — do not post exploit details publicly
before a fix is available.

## Supported versions

Only the latest deploy from `main` is supported. Fixes land on `main` and are
redeployed to Vercel.
