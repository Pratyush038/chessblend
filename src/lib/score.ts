import { habitShort } from "./habits";
import { Dist, Profile, SCALAR_KEYS, ScalarKey } from "./traits";

export const CATEGORIES = ["schedule", "tempo", "openings", "style", "endings"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  schedule: "When you play",
  tempo: "Pace & time control",
  openings: "Openings",
  style: "Board habits",
  endings: "How games end",
};

const CATEGORY_WEIGHTS: Record<Category, number> = { schedule: 0.2, tempo: 0.2, openings: 0.25, style: 0.2, endings: 0.15 };

const CATEGORY_SCALARS: Record<Category, ScalarKey[]> = {
  schedule: ["weekendShare", "gamesPerDay", "sessionLength"],
  tempo: ["clockUse", "premoveRate"],
  openings: ["loyalty"],
  style: ["kingWalk", "earlyQueen", "flankPawn", "captureRate", "checkRate", "avgLength"],
  endings: ["drawRate", "playAfterLoss"],
};

/** Population statistics produced by scripts/calibrate.ts. */
export interface Reference {
  players: number;
  pairs: number;
  scalars: Record<ScalarKey, { mean: number; std: number }>;
  /** 101 values per habit: its value at percentiles 0..100 across the pool. */
  scalarQuantiles: Record<ScalarKey, number[]>;
  rawQuantiles: number[]; // 101 values: raw score at percentiles 0..100 across random pairs
  categoryQuantiles: Record<Category, number[]>;
}

// ---------- similarity primitives ----------

/** Bhattacharyya coefficient: 1 for identical distributions, 0 for disjoint ones. */
function bc(p: Dist, q: Dist): number {
  let s = 0;
  for (const k of Object.keys(p)) if (q[k]) s += Math.sqrt(p[k] * q[k]);
  return s;
}

function cosine(p: Dist, q: Dist): number {
  let dot = 0, np = 0, nq = 0;
  for (const v of Object.values(p)) np += v * v;
  for (const v of Object.values(q)) nq += v * v;
  for (const k of Object.keys(p)) if (q[k]) dot += p[k] * q[k];
  return np && nq ? dot / Math.sqrt(np * nq) : 0;
}

/** Games with no opening name shouldn't count as a shared opening. */
function known(d: Dist): Dist {
  if (!("unknown" in d)) return d;
  const rest = { ...d };
  delete rest.unknown;
  return rest;
}

export function zScores(p: Profile, ref: Reference): Record<ScalarKey, number> {
  const z = {} as Record<ScalarKey, number>;
  for (const k of SCALAR_KEYS) {
    const { mean, std } = ref.scalars[k];
    z[k] = Math.max(-3, Math.min(3, (p.scalars[k] - mean) / (std || 1)));
  }
  return z;
}

const scalarSim = (za: number, zb: number) => Math.exp(-((za - zb) ** 2) / 8);

export function categorySimilarity(a: Profile, b: Profile, ref: Reference): Record<Category, number> {
  const za = zScores(a, ref), zb = zScores(b, ref);
  const parts: Record<Category, number[]> = {
    schedule: [bc(a.dists.hours, b.dists.hours), bc(a.dists.hours, b.dists.hours)], // hours weighted double
    tempo: [bc(a.dists.formats, b.dists.formats), bc(a.dists.formats, b.dists.formats)],
    openings: [
      cosine(known(a.dists.openingsWhite), known(b.dists.openingsWhite)),
      cosine(known(a.dists.openingsBlack), known(b.dists.openingsBlack)),
      bc(a.dists.firstMove, b.dists.firstMove),
      bc(a.dists.vsE4, b.dists.vsE4),
    ],
    style: [bc(a.dists.pieces, b.dists.pieces), bc(a.dists.castling, b.dists.castling)],
    endings: [bc(a.dists.winEnds, b.dists.winEnds), bc(a.dists.lossEnds, b.dists.lossEnds)],
  };
  const out = {} as Record<Category, number>;
  for (const c of CATEGORIES) {
    const xs = [...parts[c], ...CATEGORY_SCALARS[c].map((k) => scalarSim(za[k], zb[k]))];
    out[c] = xs.reduce((s, x) => s + x, 0) / xs.length;
  }
  return out;
}

export function rawScore(cats: Record<Category, number>): number {
  return CATEGORIES.reduce((s, c) => s + CATEGORY_WEIGHTS[c] * cats[c], 0);
}

/** Position (0..1) of x within the 101 percentile cut points. */
export function percentile(x: number, q: number[]): number {
  if (x <= q[0]) return 0;
  if (x >= q[q.length - 1]) return 1;
  let i = 0;
  while (q[i + 1] < x) i++;
  const span = q[i + 1] - q[i];
  return (i + (span ? (x - q[i]) / span : 0)) / (q.length - 1);
}

/** Map a percentile to the 25..98 display range: an average random pair lands around 60. */
export const displayScore = (pct: number) => Math.round(25 + 73 * pct);

// ---------- insights ----------

/** A habit phrase in both forms: "you plays" vs "they play" needs different verbs. */
interface Phrase { you: string; they: string }

interface TraitCopy {
  hi: Phrase; // when the habit is high
  lo: Phrase; // when the habit is low
  bothHi: string;
  bothLo?: string;
  duoHi?: string; // duo personality when both are high
}

const ph = (you: string, they: string): Phrase => ({ you, they });

const COPY: Record<ScalarKey, TraitCopy> = {
  nightShare: { hi: ph("play deep into the night", "plays deep into the night"), lo: ph("are done before 10pm", "is done before 10pm"), bothHi: "You both do your best chess after 10pm", duoHi: "The Night Owl Alliance" },
  morningShare: { hi: ph("play in the morning", "plays in the morning"), lo: ph("never play before noon", "never plays before noon"), bothHi: "You both play in the morning", duoHi: "The Early Birds" },
  weekendShare: { hi: ph("save chess for the weekend", "saves chess for the weekend"), lo: ph("play mostly on weekdays", "plays mostly on weekdays"), bothHi: "You both play mostly on weekends", bothLo: "You both play mostly Monday to Friday" },
  gamesPerDay: { hi: ph("play a lot of games a day", "plays a lot of games a day"), lo: ph("play a few games and stop", "plays a few games and stops"), bothHi: "You both play a lot of games a day", bothLo: "You both play only a handful of games a day", duoHi: "The Marathoners" },
  sessionLength: { hi: ph("play long sessions back to back", "plays long sessions back to back"), lo: ph("play short sessions", "plays short sessions"), bothHi: "You both play long back-to-back sessions", bothLo: "You both play short sessions" },
  bulletShare: { hi: ph("live in bullet", "lives in bullet"), lo: ph("stay away from bullet", "stays away from bullet"), bothHi: "Most of your games are bullet", bothLo: "You both stay away from bullet", duoHi: "The Bullet Players" },
  rapidShare: { hi: ph("prefer slower rapid games", "prefers slower rapid games"), lo: ph("rarely play rapid", "rarely plays rapid"), bothHi: "You both prefer longer games", duoHi: "Slow and Steady" },
  clockUse: { hi: ph("use most of the clock", "uses most of the clock"), lo: ph("move fast and keep time in the bank", "moves fast and keeps time in the bank"), bothHi: "You both use most of your clock", bothLo: "You both play fast and keep time on the clock" },
  premoveRate: { hi: ph("premove constantly", "premoves constantly"), lo: ph("rarely premove", "rarely premoves"), bothHi: "You both premove a lot", duoHi: "The Premovers" },
  loyalty: { hi: ph("stick to a few openings", "sticks to a few openings"), lo: ph("play a different opening every game", "plays a different opening every game"), bothHi: "You both stick to the same few openings", bothLo: "You both try new openings all the time", duoHi: "The Loyalists" },
  e4Share: { hi: ph("open with 1.e4", "opens with 1.e4"), lo: ph("avoid 1.e4", "avoids 1.e4"), bothHi: "You both open with 1.e4", bothLo: "You both open with something other than 1.e4" },
  kingWalk: { hi: ph("take the king for walks", "takes the king for walks"), lo: ph("keep the king tucked away", "keeps the king tucked away"), bothHi: "You both move your king a lot", duoHi: "The King Walkers" },
  earlyQueen: { hi: ph("bring the queen out early", "brings the queen out early"), lo: ph("keep the queen at home", "keeps the queen at home"), bothHi: "You both bring the queen out early", duoHi: "Early Queens" },
  flankPawn: { hi: ph("push the g- and h-pawns early", "pushes the g- and h-pawns early"), lo: ph("leave the flank pawns alone", "leaves the flank pawns alone"), bothHi: "You both push the g- and h-pawns early", duoHi: "The Pawn Stormers" },
  longCastle: { hi: ph("castle queenside", "castles queenside"), lo: ph("castle short", "castles short"), bothHi: "You both like castling queenside" },
  noCastle: { hi: ph("often skip castling", "often skips castling"), lo: ph("always castle", "always castles"), bothHi: "You both often skip castling", bothLo: "You both always castle" },
  captureRate: { hi: ph("trade pieces whenever possible", "trades pieces whenever possible"), lo: ph("keep pieces on the board", "keeps pieces on the board"), bothHi: "You both trade pieces whenever possible", bothLo: "You both keep pieces on the board" },
  checkRate: { hi: ph("give a lot of checks", "gives a lot of checks"), lo: ph("rarely give check", "rarely gives check"), bothHi: "You both give a lot of checks", duoHi: "The Checkers" },
  avgLength: { hi: ph("play long games", "plays long games"), lo: ph("finish games quickly", "finishes games quickly"), bothHi: "You both play long games", bothLo: "You both finish games quickly" },
  drawRate: { hi: ph("take a lot of draws", "takes a lot of draws"), lo: ph("almost never draw", "almost never draws"), bothHi: "You both draw more than most", bothLo: "You both play for a result every game", duoHi: "The Peacemakers" },
  flagWins: { hi: ph("win a lot on time", "wins a lot on time"), lo: ph("rarely win on time", "rarely wins on time"), bothHi: "A big share of your wins are on time", duoHi: "The Flag Hunters" },
  mateWins: { hi: ph("win by checkmate", "wins by checkmate"), lo: ph("rarely win by checkmate", "rarely wins by checkmate"), bothHi: "You both finish games with checkmate", duoHi: "The Finishers" },
  resignRate: { hi: ph("resign once it's lost", "resigns once it's lost"), lo: ph("play on to the end", "plays on to the end"), bothHi: "You both resign once it's over", bothLo: "You both play on until the very end", duoHi: "The Good Sports" },
  playAfterLoss: { hi: ph("start the next game right after a loss", "starts the next game right after a loss"), lo: ph("take a break after a loss", "takes a break after a loss"), bothHi: "After a loss you both start a new game within minutes", bothLo: "You both take a break after a loss", duoHi: "The Rematch Club" },
};

export interface Insight {
  trait: ScalarKey;
  /** Written for player A ("You ..."). */
  text: string;
  /** The same insight with both names, for anyone else viewing the result. */
  third: string;
  strength: number;
  /** Both players' actual numbers for this habit (A, then B), e.g. ["41%", "38%"]. */
  values?: [string, string];
}

export interface SharedOpening {
  name: string;
  color: "white" | "black";
  shareA: number;
  shareB: number;
  /** Player A's usual first moves in it, for the board diagram. */
  line?: string[];
}

export interface BlendResult {
  score: number;
  percentile: number;
  categories: { key: Category; label: string; score: number }[];
  shared: Insight[];
  opposites: Insight[];
  sharedOpenings: SharedOpening[];
  personality: { name: string; tagline: string };
}

function sharedOpenings(a: Profile, b: Profile): SharedOpening[] {
  const out: SharedOpening[] = [];
  for (const color of ["white", "black"] as const) {
    const da = color === "white" ? a.dists.openingsWhite : a.dists.openingsBlack;
    const db = color === "white" ? b.dists.openingsWhite : b.dists.openingsBlack;
    for (const k of Object.keys(da)) {
      if (k === "unknown" || !db[k]) continue;
      if (Math.min(da[k], db[k]) >= 0.05) {
        const name = a.facts.openingNames[k] ?? b.facts.openingNames[k];
        const tops = (p: Profile) => (color === "white" ? p.facts.topWhite : p.facts.topBlack);
        const line = [...tops(a), ...tops(b)].find((o) => o.name === name && o.line)?.line;
        out.push({ name, color, shareA: da[k], shareB: db[k], line });
      }
    }
  }
  return out.sort((x, y) => Math.min(y.shareA, y.shareB) - Math.min(x.shareA, x.shareB)).slice(0, 3);
}

/** `a` is the app user ("you", named `me` in the third-person text); `b` is the friend. */
export function blend(a: Profile, b: Profile, friend: string, ref: Reference, me = "They"): BlendResult {
  const cats = categorySimilarity(a, b, ref);
  const pct = percentile(rawScore(cats), ref.rawQuantiles);
  const score = displayScore(pct);
  const za = zScores(a, ref), zb = zScores(b, ref);

  const shared: Insight[] = [];
  const opposites: Insight[] = [];
  for (const k of SCALAR_KEYS) {
    const c = COPY[k];
    const va = habitShort(k, a.scalars[k]), vb = habitShort(k, b.scalars[k]);
    const values: [string, string] | undefined = va && vb ? [va, vb] : undefined;
    if (za[k] >= 0.75 && zb[k] >= 0.75) {
      shared.push({ trait: k, text: c.bothHi, third: bothThird(c.bothHi), strength: Math.min(za[k], zb[k]) + 0.25, values });
    } else if (c.bothLo && za[k] <= -0.75 && zb[k] <= -0.75) {
      // Low-side matches are usually less remarkable, so they rank a bit lower.
      shared.push({ trait: k, text: c.bothLo, third: bothThird(c.bothLo), strength: Math.min(-za[k], -zb[k]), values });
    } else if (Math.abs(za[k] - zb[k]) >= 2) {
      const aHigh = za[k] > zb[k];
      const text = aHigh
        ? `You ${c.hi.you}, while ${friend} ${c.lo.they}`
        : `${friend} ${c.hi.they}, while you ${c.lo.you}`;
      const third = aHigh
        ? `${me} ${c.hi.they}, while ${friend} ${c.lo.they}`
        : `${friend} ${c.hi.they}, while ${me} ${c.lo.they}`;
      opposites.push({ trait: k, text, third, strength: Math.abs(za[k] - zb[k]), values });
    }
  }
  shared.sort((x, y) => y.strength - x.strength);
  opposites.sort((x, y) => y.strength - x.strength);

  return {
    score,
    percentile: pct,
    categories: CATEGORIES.map((c) => ({
      key: c,
      label: CATEGORY_LABELS[c],
      score: displayScore(percentile(cats[c], ref.categoryQuantiles[c])),
    })),
    shared: shared.slice(0, 5),
    opposites: opposites.slice(0, 3),
    sharedOpenings: sharedOpenings(a, b),
    personality: personality(score, shared, opposites),
  };
}

/** "You both play late" -> "Both play late"; "Most of your games are bullet" -> "Most of their games are bullet". */
function bothThird(t: string): string {
  return t.replace(/^You both /, "Both ").replace(/\byour\b/g, "their").replace(/\byou both\b/g, "they both").replace(/\byou\b/g, "they");
}

function personality(score: number, shared: Insight[], opposites: Insight[]): { name: string; tagline: string } {
  const top = shared.find((s) => COPY[s.trait].duoHi && s.text === COPY[s.trait].bothHi);
  if (top && score >= 55) return { name: COPY[top.trait].duoHi!, tagline: top.text };
  if (score >= 88) return { name: "Chess Soulmates", tagline: "Same hours, same habits, same openings. Are you sure you're two people?" };
  if (opposites.length && score < 50) {
    const o = opposites[0].trait;
    if (o === "nightShare" || o === "morningShare") return { name: "Day & Night", tagline: "One of you plays while the other sleeps." };
    if (o === "clockUse" || o === "bulletShare" || o === "rapidShare") return { name: "The Tortoise & The Hare", tagline: "One thinks, one blitzes. Somehow it works." };
    return { name: "Opposites Attract", tagline: "Different in almost every way, which makes for a good team." };
  }
  if (score >= 70) return { name: "Natural Teammates", tagline: "You'd make a great bughouse team." };
  return { name: "The Balanced Pair", tagline: "Enough in common to get along, enough different to keep it interesting." };
}
