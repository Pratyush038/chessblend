import { possessive } from "./openings";
import { EndReason, Game, Result, TimeClass } from "./types";

export type TogetherScope = "all" | "partial" | "year" | "recent";

/**
 * Stats about the games two players have played against each other, from player A's side
 * ("a" = player A, "b" = the opponent). Kept small: it is cached with each player's profile.
 */
export interface TogetherStats {
  games: number;
  wins: number; // A's wins
  draws: number;
  losses: number; // A's losses (B's wins)
  first: number; // ms epoch of the first game in our data
  last: number;
  /**
   * What the stats cover: "all" (full history), "partial" (full-history lookup that ran out of time,
   * so from `first` onwards), "year" (the past 12 months), or "recent" (a very active player hit
   * the game cap, so only their latest games).
   */
  scope: TogetherScope;
  mainFormat: TimeClass;
  topOpening: { name: string; games: number } | null;
  bestStreak: { who: "a" | "b"; games: number; month: number } | null; // month: ms epoch of the streak's last game
  /** `sans`: the game's moves, to draw the final position. */
  fastestWin: { who: "a" | "b"; moves: number; end: EndReason; url?: string; at: number; sans: string[] } | null;
  /** `who` won it ("draw" if nobody did); `end` is how it finished. Older stored results lack both. */
  longestGame: { moves: number; url?: string; at: number; timeClass: TimeClass; who?: "a" | "b" | "draw"; end?: EndReason } | null;
  /** Variant games (Chess960, crazyhouse...) included in games/wins/draws/losses but in no other stat. */
  variants?: number;
  flagged: number; // games decided on time
  checkmates: number;
  backToBack: number; // games started within 5 minutes of the previous one ending
}

const fullMoves = (g: Game) => Math.ceil(g.moves.length / 2);

/** Summarise games between one player and one opponent. `games` are from that player's side. */
export function summariseTogether(games: Game[], scope: TogetherScope): TogetherStats | null {
  if (!games.length) return null;
  const gs = [...games].sort((x, y) => x.startAt - y.startAt);

  let wins = 0, draws = 0, losses = 0, flagged = 0, checkmates = 0, backToBack = 0;
  const formats: Record<string, number> = {};
  const openings: Record<string, number> = {};
  let streak: { who: "a" | "b"; games: number; month: number } | null = null;
  let run = { who: "a" as "a" | "b", games: 0 };
  let fastest: TogetherStats["fastestWin"] = null;
  let longest: TogetherStats["longestGame"] = null;

  for (let i = 0; i < gs.length; i++) {
    const g = gs[i];
    if (g.result === "win") wins++;
    else if (g.result === "draw") draws++;
    else losses++;
    if (g.end === "timeout") flagged++;
    if (g.end === "mate") checkmates++;
    if (i > 0 && g.startAt - gs[i - 1].endAt <= 5 * 60_000) backToBack++;
    formats[g.timeClass] = (formats[g.timeClass] ?? 0) + 1;
    if (g.opening !== "Unknown") openings[possessive(g.opening)] = (openings[possessive(g.opening)] ?? 0) + 1;

    // Winning streaks: draws break them.
    if (g.result === "draw") run = { who: "a", games: 0 };
    else {
      const who = g.result === "win" ? "a" : "b";
      run = run.who === who && run.games > 0 ? { who, games: run.games + 1 } : { who, games: 1 };
      if (run.games >= 3 && (!streak || run.games > streak.games)) streak = { ...run, month: g.endAt };
    }

    const moves = fullMoves(g);
    // A checkmate counts at any length; an early resignation is usually a disconnect or a misclick.
    const decisive = g.end === "mate" || (g.end === "resign" && moves >= 10);
    if (g.result !== "draw" && decisive && (!fastest || moves < fastest.moves)) {
      fastest = { who: g.result === "win" ? "a" : "b", moves, end: g.end, url: g.url, at: g.endAt, sans: g.moves };
    }
    if (!longest || moves > longest.moves) {
      longest = { moves, url: g.url, at: g.endAt, timeClass: g.timeClass, who: g.result === "win" ? "a" : g.result === "loss" ? "b" : "draw", end: g.end };
    }
  }

  const top = Object.entries(openings).sort((x, y) => y[1] - x[1])[0];
  return {
    games: gs.length,
    wins,
    draws,
    losses,
    first: gs[0].startAt,
    last: gs[gs.length - 1].endAt,
    scope,
    mainFormat: Object.entries(formats).sort((x, y) => y[1] - x[1])[0][0] as TimeClass,
    topOpening: top && top[1] >= 2 ? { name: top[0], games: top[1] } : null,
    bestStreak: streak,
    fastestWin: fastest,
    longestGame: longest,
    flagged,
    checkmates,
    backToBack,
  };
}

/** Add variant results to the head-to-head record (they count there and nowhere else). */
export function withVariants(t: TogetherStats | null, results: Result[]): TogetherStats | null {
  if (!t || !results.length) return t;
  const n = (r: Result) => results.filter((x) => x === r).length;
  return { ...t, games: t.games + results.length, wins: t.wins + n("win"), draws: t.draws + n("draw"), losses: t.losses + n("loss"), variants: results.length };
}

/** The same stats seen from the opponent's side. */
export function flipTogether(t: TogetherStats): TogetherStats {
  const swap = (w: "a" | "b"): "a" | "b" => (w === "a" ? "b" : "a");
  return {
    ...t,
    wins: t.losses,
    losses: t.wins,
    bestStreak: t.bestStreak && { ...t.bestStreak, who: swap(t.bestStreak.who) },
    fastestWin: t.fastestWin && { ...t.fastestWin, who: swap(t.fastestWin.who) },
    longestGame: t.longestGame && { ...t.longestGame, who: t.longestGame.who && t.longestGame.who !== "draw" ? swap(t.longestGame.who) : t.longestGame.who },
  };
}

/**
 * Per-opponent stats for the players someone faced most (at least twice, top 100), keyed by
 * lowercase username. The cap keeps the cached profile small; a friend you'd blend with is
 * almost always among your most frequent opponents.
 */
export function togetherByOpponent(games: Game[], scope: TogetherScope): Record<string, TogetherStats> {
  const byOpp = new Map<string, Game[]>();
  for (const g of games) {
    const k = g.opponent.toLowerCase();
    const list = byOpp.get(k);
    if (list) list.push(g);
    else byOpp.set(k, [g]);
  }
  const out: Record<string, TogetherStats> = {};
  const frequent = [...byOpp].filter(([, list]) => list.length >= 2).sort((x, y) => y[1].length - x[1].length).slice(0, 100);
  for (const [k, list] of frequent) {
    const s = summariseTogether(list, scope);
    if (s) out[k] = s;
  }
  return out;
}
