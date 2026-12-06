# Changelog

All notable changes to Modi Promise Pop are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project aims for [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- README hero imagery: live gameplay screenshot and the original approved
  archer illustration (`docs/images/`).
- GitHub Actions CI (`.github/workflows/ci.yml`): type-check, unit tests and
  production build on every push/PR to `main`.
- Pull-request template, Open Graph / Twitter share meta tags with a
  1280×640 `public/social-preview.png`, package metadata (license,
  repository, keywords) for discovery.
- GitHub repository description, homepage and discoverability topics.

## [1.0.0]

First complete release of the tap-anywhere ballistic edition.

### Added

- **Ballistic shooting**: tap/click anywhere in the play area fires a true
  gravity-driven arrow (fixed 1/120 s steps, swept-segment CCD against moving
  balloons). No homing — shots can miss and moving targets must be led.
- **Unified character rig** built on the single approved 1313×1198 archer
  illustration: dynamic bowstring through the exact nock tips, one
  authoritative nocked arrow, cohesive breathing/draw-brace, deterministic
  pose with no drift across repeated shots.
- Lane-based balloon flight kept inside the ±40° cone for a guaranteed
  reaction window, with minimum spawn separation.
- Retuned difficulty table (spawn intervals, speeds, caps, group spawns)
  across Easy/Normal/Hard, with matching unit tests.
- 21 verified sourced reveal cards (commitments vs current controversies)
  shown via the compact reveal ticker and the About & Sources screen.
- Rig QA harnesses: 100-shot stability run, aim-extreme captures, hand-pose
  verification and projectile shot logging.

### Changed

- Boot preload switched to the unified character/arrow/fingers assets; the
  superseded `rahul2/` layer sprites were removed.
- E2E smoke test updated for lead-aiming, tap-empty-space shots and ballistic
  ticker retries.

[Unreleased]: https://github.com/samm329-ui/Modivation/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/samm329-ui/Modivation/releases/tag/v1.0.0
