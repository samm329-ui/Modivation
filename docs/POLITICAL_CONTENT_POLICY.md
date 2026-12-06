# Political Content Policy — Modi Promise Pop

This game is political satire. Its credibility depends on the reveals being
accurate, sourced, and fair-minded enough that a player who disagrees
politically can still verify every card. This document is the editorial law
for `src/data/political-content.ts`.

## 1. Nature & boundaries

- Unofficial parody; not affiliated with any party, government, or figure.
- Commentary is limited to **public political commitments, slogans, schemes,
  and documented controversies in a public capacity**.
- **No commentary on personal/private life. No defamation.** Allegations are
  always attributed to their makers; nothing is presented as established fact
  unless a court/record establishes it.
- Balloon-popping is fictional cartoon slapstick; no real-world harm is
  implied or encouraged.

## 2. Two strictly separate categories

| Category | Meaning | In-game label |
| --- | --- | --- |
| **Commitment** (`manifesto_promise` / `campaign_commitment`) | A pledge from a manifesto or a dated campaign announcement | `PROMISE REVEALED` |
| **Current controversy** (`current_controversy`) | An ongoing dispute — **never a "broken promise"** | `CURRENT CONTROVERSY` |

The content manager draws from separate pools (≈80% commitments / 20%
controversies). A controversy can never be substituted/displayed as a promise.

## 3. Delivery statuses (commitments only)

`unfulfilled` · `partially_delivered` · `in_progress` · `disputed` ·
`implemented` · `not_yet_assessable` (slogans).

Rules:

- A slogan/scheme is **not** automatically an unfulfilled promise.
- Partial delivery must say so (e.g. law passed, effect pending).
- `disputed` requires **both** the government's position and the critical
  assessment, worded neutrally and attributed.
- Never invent quotations, figures, or dates. If a number/deadline isn't in
  the source, it doesn't go on the card (see the employment and farmers'
  income corrections in the inventory below).

## 4. Verification workflow (required for publication)

Every published card must have: original commitment text, source name + year
+ URL, delivery status with evidence timeline, government position and/or
critical assessment where the assessment is contested, `lastVerified` date,
`reviewBy` date, and `reviewStatus: "verified"`.

Lifecycle: `draft → under_review → verified → expired/rejected`. Only
`verified` cards render in game (enforced by `isPublishable` and unit tests).
Controversies **expire automatically** after `reviewBy` and stop appearing as
"current" until re-verified. Corrections: open a *Content correction* issue
with a source link; disputed cards are re-verified or withheld.

## 5. Card inventory (v1.0 — 21 published + 1 withheld draft)

### Commitments — manifesto 2014 (source: BJP Election Manifesto 2014)

| Card | Status | Editorial note |
| --- | --- | --- |
| 33% Women's Reservation | in_progress | 2023 amendment enacted; effect pending census/delimitation. Not called "unfulfilled". |
| Black Money Recovery | partially_delivered | SIT + 2015 Act real; total recovery unquantified — said so. |
| Employment & Job Creation | disputed | **Correction:** "2 crore jobs/year" is *not* in the manifesto text; card states this. |
| Farmers' Profitability (+50% over cost) | disputed | 2014 pledge vs 2018 MSP formula kept distinct; cost basis disputed. |
| Clean Ganga | in_progress | Namami Gange from 2015; outcomes ongoing. |
| National Agriculture Market (eNAM) | implemented | "Implemented" = platform launched 2016; outcomes assessed separately. |
| Smart Cities | partially_delivered | Mission + 100 cities; deadlines extended, uneven delivery. |
| Bullet Train | in_progress | Sanctioned 2015 (Mumbai–Ahmedabad); completion slipped. |
| Housing for All (PMAY) | partially_delivered | Large-scale delivery; 2022 horizon extended. |
| Lokpal & Anti-Corruption | partially_delivered | Appointed 2019 after delay; effectiveness debated. |
| Digital India | in_progress | Programme from 2015; access/privacy debates continue. |
| Swachh Bharat | partially_delivered | ODF declared 2019; usage/sustainability mixed findings. |
| Ram Temple at Ayodhya | implemented | Pure public-record timeline: 2014 manifesto → 2019 SC judgment → 2024 consecration. |
| One Rank One Pension | partially_delivered | Scheme from 2015; formula disputed by veterans' groups. |

### Campaign commitments

| Card | Status | Note |
| --- | --- | --- |
| Doubling Farmers' Income by 2022 | disputed | **Correction:** announced 2016, *not* in the 2014 manifesto; baseline disputes noted. |
| Make in India | in_progress | Launched Sep 2014; manufacturing-share assessments differ. |
| Achhe Din | not_yet_assessable | Labelled a slogan reference, never a quantified broken promise. |

### Current controversies (separate pool, expiring 2027-03-31)

| Card | Note |
| --- | --- |
| Electoral Bonds | 2018 scheme; Supreme Court struck it down Feb 2024 (record). Govt defence + critics both shown. |
| Manipur Violence & Accountability | 2023 onwards; figures vary by source — card says so; allegations attributed. |
| Data Protection & Privacy (DPDP 2023) | Act is fact; exemptions/independence debated both sides. |
| Parliamentary Scrutiny Debate | PRS-tracked sittings/referrals; interpretations contested. |

### Withheld draft (never published)

- **`controversy-delimitation-2026-DRAFT`** — December 2026 delimitation
  assertions from secondary drafting were **not** re-verifiable against
  official legislative records at build time, so the card is kept in the data
  file with `reviewStatus: "draft"` and an explicit do-not-publish note. The
  content manager can never draw it (unit-tested). Publish only after
  verifying passage, census basis, ratification/assent status against
  Sansad/PRS records — and then as a *controversy*, not a promise.

## 6. Sources used

- BJP Election Manifesto 2014 — <https://library.bjp.org/jspui/handle/123456789/252>
- BBC, *How many promises did the Modi government keep?* (2019 report card: fulfilled / in-progress / no-progress over 346 items) — <https://news.files.bbci.co.uk/include/vjsthasia/386-modi-report-card/english/app/test--news-app.html>
- PRS Legislative Research — <https://prsindia.org/>
- Supreme Court of India — <https://www.sci.gov.in/>
- Programme/record sites linked per-card where applicable (eNAM, NHSRCL, PMAY-Urban, Smart Cities Mission).

## 7. Update cadence

Manifesto cards: re-verify when new delivery evidence emerges. Campaign
cards: on new official actions. Controversies: weekly review in principle;
hard expiry via `reviewBy`. All 2026-12-06-benchmarked cards carry
`lastVerified: 2026-12-06`. No live news API is used — content ships bundled
and is redeployed when edited.
