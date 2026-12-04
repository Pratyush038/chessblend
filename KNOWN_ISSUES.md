# Known issues

Shortcomings found during the MVP. To fix later.

## Openings comparison (`src/lib/score.ts`, `src/lib/traits.ts`)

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

## Masters mode

- **Only 35 masters.** Several big names were skipped: no recent games on that account (Gukesh, Arjun Erigaisi),
  or the account couldn't be verified. Add more candidates in `scripts/build-masters.ts`.
- **Noisy profiles for some masters:** a few have under 120 games in the window (Anish Giri, John Bartholomew,
  Levon Aronian).
- **Offsets are tuned on 166 players.** Balanced on the pool, but the most common #1 among real users may still
  drift. Recheck once there is real traffic.
- **The match % is relative**, not absolute: it ranks the pair against all player-master pairs in the pool.

## Results and sharing

- **Dev results don't survive restarts:** without Redis, stored results live in memory and vanish when the dev server
  restarts (fine locally; production needs Upstash).
- **"You" detection is per browser:** the creator is remembered in localStorage, so opening your own link on another
  device shows names instead of "You".

## Games together

- **Chess.com full history takes time:** about 20 s for two players active since 2020, more for longer histories.
  It runs in the background; anyone who taps straight to the head-to-head card first sees last year's numbers
  with "Still counting older games…", and the card updates in place. Histories that don't finish within the
  240 s budget show "Since <month>" instead of all-time.
- **Background work needs a long function limit:** `/api/blend` sets `maxDuration = 300`, which Vercel allows
  with Fluid compute. On a shorter limit the backfill is cut off and the record falls back to "Since <month>".
- **Rate limits:** the backfill runs alongside the two profile fetches, so Chess.com may occasionally answer 429;
  `getJson` backs off and retries, which only slows the backfill.
- **Cross-platform pairs get no slide**, since they can't have played each other.
- **One-off games are skipped:** a single game together on Chess.com isn't stored; pairs need 2+ games.

## Personalities and insights

- **Percentiles come from a 166-player pool** (120 Chess.com, 46 Lichess), so "Top 5% of players" means top 5%
  of that pool, not of everyone on the site.
- **Older stored results have no personalities**; their stories skip those cards.
