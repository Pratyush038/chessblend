# Known issues

Shortcomings found during the MVP. To fix later.

## Openings comparison (`src/lib/score.ts`, `src/lib/traits.ts`)

- **"Unknown" counts as an opening.** It is hidden from the displayed lists but still part of the
  `openingsWhite` / `openingsBlack` distributions, so two players with many unlabelled games get a
  false boost in the cosine similarity. Drop the `unknown` key before comparing.
- **Family level is coarse.** "Sicilian Defense: Najdorf" and "Sicilian Defense: Dragon" both become
  "Sicilian Defense", so very different repertoires look identical. Variation level would be rarer and
  noisier with ~500 games; maybe blend both levels.
- **Names only, not move order.** Openings are matched by the platform's name, not by the moves played.
  The first-move and reply-to-e4 checks catch only part of this.
- **Opening reflects the opponent too.** The opening name depends on both sides' moves, so "your" Black
  opening is partly what your opponents choose as White. Could compare only the player's own moves
  (e.g. first 3-4 own moves).

## Score bias (from `scripts/bias-check.ts`)

- **Cross-platform pairs score lower:** cross-platform pairs average the 45.7th percentile vs 52.9 for same-platform pairs.
- **Large rating gaps score lower:** pairs 600+ points apart average the 44.3rd percentile vs 62.8 for pairs under 200 apart.
- **Players with typical habits match everyone.** prats_3's median against the pool is 74; EricRosen's is 53. Some
  players will see high scores with almost anyone.
- **Small reference pool:** 166 players (120 Chess.com, 46 Lichess). Lichess is under-represented.

## Time zone (`src/lib/timezone.ts`)

- One fixed UTC offset per country: no DST, and big countries (US, BR, RU, AU...) are wrong for most
  regions. This affects night/morning/weekend habits and the peak hour. No country means UTC.

## Fetching

- **Lichess is slow:** about 20 s for 500 games anonymously (~20 games/s). The first blend with a Lichess player feels slow.
- **Chess.com clocks dropped on mismatch:** clocks are thrown away when their count doesn't match the move count. These
  games still count but are left out of the clock and premove habits.
- Fetches are serial on purpose (Chess.com rate limits). There is no backoff tuning or queue for bursts of traffic yet.

## Cache / infra

- **Redis path untested:** the Upstash path has not been tested against a real database (only the in-memory fallback).
- **Celebrity chips not pre-warmed:** the first click on Hikaru, GothamChess or EricRosen hits the APIs live.
- **Hard Vercel limit:** `maxDuration = 60` s on the API route; a cold Lichess + Chess.com pair is close to that on slow days.
