import type { ScalarKey } from "./traits";

/**
 * How each habit is shown as a number: `big` is the headline figure, `label` the words under it.
 * Labels are written without pronouns so they read the same for "you" and for a friend's name.
 */
export interface Figure { big: string; label: string }

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const HABIT_FIGURE: Partial<Record<ScalarKey, (v: number) => Figure>> = {
  nightShare: (v) => ({ big: pct(v), label: "of games played after 10pm" }),
  morningShare: (v) => ({ big: pct(v), label: "of games played before 11am" }),
  weekendShare: (v) => ({ big: pct(v), label: "of games played on weekends" }),
  gamesPerDay: (v) => ({ big: String(Math.round(v)), label: "games on a typical chess day" }),
  sessionLength: (v) => ({ big: String(Math.round(v)), label: "games per session, back to back" }),
  bulletShare: (v) => ({ big: pct(v), label: "of games are bullet" }),
  rapidShare: (v) => ({ big: pct(v), label: "of games are rapid or slower" }),
  clockUse: (v) => ({ big: pct(v), label: "of the clock used in a typical game" }),
  premoveRate: (v) => (v >= 0.02 ? { big: `1 in ${Math.round(1 / v)}`, label: "moves is a premove" } : { big: pct(v), label: "of moves are premoves" }),
  // loyalty is the sum of squared opening shares, so 1/loyalty is the "effective" number of openings.
  loyalty: (v) => ({ big: String(Math.max(1, Math.round(1 / Math.max(v, 1e-6)))), label: "openings in regular rotation" }),
  e4Share: (v) => ({ big: pct(v), label: "of White games start with 1.e4" }),
  kingWalk: (v) => ({ big: v.toFixed(1), label: "king moves per game before move 30" }),
  earlyQueen: (v) => ({ big: pct(v), label: "of games with the queen out by move 6" }),
  flankPawn: (v) => ({ big: pct(v), label: "of games push the g- or h-pawn by move 8" }),
  longCastle: (v) => ({ big: pct(v), label: "of castles are queenside" }),
  noCastle: (v) => ({ big: pct(v), label: "of long games without ever castling" }),
  checkRate: (v) => ({ big: pct(v), label: "of moves give check" }),
  avgLength: (v) => ({ big: String(Math.round(v)), label: "moves in an average game" }),
  drawRate: (v) => ({ big: pct(v), label: "of games end in a draw" }),
  flagWins: (v) => ({ big: pct(v), label: "of wins come on time" }),
  mateWins: (v) => ({ big: pct(v), label: "of wins are checkmates" }),
  resignRate: (v) => ({ big: pct(1 - v), label: "of lost games played on instead of resigning" }),
  playAfterLoss: (v) => ({ big: pct(v), label: "of losses followed by a new game within 3 minutes" }),
};

/** Units for side-by-side numbers, so "17%" can't be misread next to a sentence about the opposite. */
const SHORT_UNIT: Partial<Record<ScalarKey, string>> = {
  nightShare: "after 10pm", morningShare: "before 11am", weekendShare: "on weekends",
  gamesPerDay: "a day", sessionLength: "in a row", bulletShare: "bullet", rapidShare: "rapid",
  clockUse: "of the clock", premoveRate: "premoved", loyalty: "openings", e4Share: "1.e4",
  kingWalk: "king moves", earlyQueen: "early queen", flankPawn: "early g/h-pawn", longCastle: "queenside",
  noCastle: "never castled", checkRate: "checks", avgLength: "moves", drawRate: "draws",
  flagWins: "wins on time", mateWins: "wins by mate", resignRate: "played on", playAfterLoss: "instant requeue",
};

/** Short form for side-by-side comparisons ("41% after 10pm", "24 a day"). */
export function habitShort(k: ScalarKey, v: number): string | null {
  const f = HABIT_FIGURE[k]?.(v);
  if (!f) return null;
  return SHORT_UNIT[k] ? `${f.big} ${SHORT_UNIT[k]}` : f.big;
}
