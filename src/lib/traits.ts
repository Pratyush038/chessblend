import { openingKey, possessive } from "./openings";
import { Game, PlayerInfo } from "./types";

export type Dist = Record<string, number>; // shares summing to ~1

/** Scalar habits. Each one is compared between players as a z-score against the reference population. */
export const SCALAR_KEYS = [
  "nightShare", "morningShare", "weekendShare", "gamesPerDay", "sessionLength",
  "bulletShare", "rapidShare", "clockUse", "premoveRate",
  "loyalty", "e4Share",
  "kingWalk", "earlyQueen", "flankPawn", "longCastle", "noCastle", "captureRate", "checkRate", "avgLength",
  "drawRate", "flagWins", "mateWins", "resignRate", "playAfterLoss",
] as const;
export type ScalarKey = (typeof SCALAR_KEYS)[number];

export interface Profile {
  games: number;
  scalars: Record<ScalarKey, number>;
  dists: {
    hours: Dist; formats: Dist; firstMove: Dist; vsE4: Dist;
    openingsWhite: Dist; openingsBlack: Dist; castling: Dist; pieces: Dist; winEnds: Dist; lossEnds: Dist;
  };
  /** Human-readable extras for the result cards. */
  facts: {
    peakHour: number; // local hour 0-23
    favouritePiece: string;
    /** `line`: the player's most common first moves in that opening (SAN, both sides), for board diagrams. */
    topWhite: { name: string; share: number; line?: string[] }[];
    topBlack: { name: string; share: number; line?: string[] }[];
    openingNames: Record<string, string>; // openingKey -> display name
  };
}

/** Plies kept for opening diagrams: four moves each, enough to show the opening's shape. */
const LINE_PLIES = 8;

const PIECE_NAMES: Record<string, string> = { P: "Pawn", N: "Knight", B: "Bishop", R: "Rook", Q: "Queen", K: "King" };

function normalise(counts: Record<string, number>): Dist {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const out: Dist = {};
  if (!total) return out;
  for (const [k, v] of Object.entries(counts)) out[k] = v / total;
  return out;
}

function inc(m: Record<string, number>, k: string, by = 1) {
  m[k] = (m[k] ?? 0) + by;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function buildProfile(games: Game[], info: PlayerInfo): Profile {
  const sorted = [...games].sort((a, b) => a.startAt - b.startAt);
  const n = sorted.length;
  const localHour = (ms: number) => new Date(ms + info.utcOffset * 3600_000).getUTCHours();
  const localDay = (ms: number) => new Date(ms + info.utcOffset * 3600_000).getUTCDay();
  const localDate = (ms: number) => new Date(ms + info.utcOffset * 3600_000).toISOString().slice(0, 10);

  const hours: Record<string, number> = {};
  const hourly = new Array(24).fill(0);
  const formats: Record<string, number> = {};
  const firstMove: Record<string, number> = {};
  const vsE4: Record<string, number> = {};
  const openW: Record<string, number> = {};
  const openB: Record<string, number> = {};
  const openAll: Record<string, number> = {};
  const openingNames: Record<string, string> = {};
  const lineCounts: Record<string, Record<string, number>> = {}; // "white:italian game" -> first moves -> count
  const castling: Record<string, number> = {};
  const pieces: Record<string, number> = {};
  const winEnds: Record<string, number> = {};
  const lossEnds: Record<string, number> = {};
  const days = new Set<string>();

  let weekend = 0, night = 0, morning = 0;
  let kingWalkSum = 0, earlyQueen = 0, flankPawn = 0, ownMovesTotal = 0, captures = 0, checks = 0;
  let longCastles = 0, castled = 0, longGames = 0, noCastleLong = 0;
  let draws = 0, wins = 0, losses = 0;
  const clockUse: number[] = [];
  let premoves = 0, timedMoves = 0;

  for (const g of sorted) {
    const h = localHour(g.startAt);
    hourly[h]++;
    inc(hours, String(Math.floor(h / 4))); // six 4-hour buckets
    if (h >= 22 || h < 5) night++;
    if (h >= 5 && h < 11) morning++;
    const d = localDay(g.startAt);
    if (d === 0 || d === 6) weekend++;
    days.add(localDate(g.startAt));
    inc(formats, g.timeClass);

    const key = openingKey(g.opening);
    openingNames[key] ??= possessive(g.opening);
    if (key !== "unknown" && g.moves.length >= LINE_PLIES) {
      const byLine = (lineCounts[`${g.color}:${key}`] ??= {});
      const line = g.moves.slice(0, LINE_PLIES).join(" ");
      byLine[line] = (byLine[line] ?? 0) + 1;
    }
    inc(g.color === "white" ? openW : openB, key);
    inc(openAll, key);
    if (g.color === "white" && g.moves[0]) inc(firstMove, g.moves[0].replace(/[+#]/g, ""));
    if (g.color === "black" && g.moves[0] === "e4" && g.moves[1]) inc(vsE4, g.moves[1].replace(/[+#]/g, ""));

    // Walk own moves only.
    const ownParity = g.color === "white" ? 0 : 1;
    let ownIdx = 0, kingMoves = 0, castleSide = "";
    let queenEarly = false, flankEarly = false;
    for (let i = ownParity; i < g.moves.length; i += 2) {
      const san = g.moves[i];
      ownIdx++;
      ownMovesTotal++;
      if (san.includes("x")) captures++;
      if (/[+#]$/.test(san)) checks++;
      if (san.startsWith("O-O")) {
        castleSide ||= san.startsWith("O-O-O") ? "long" : "short";
        inc(pieces, "K");
        continue;
      }
      const piece = /^[KQRBN]/.test(san) ? san[0] : "P";
      inc(pieces, piece);
      if (piece === "K" && ownIdx <= 30) kingMoves++;
      if (piece === "Q" && ownIdx <= 6) queenEarly = true;
      if (piece === "P" && ownIdx <= 8 && /^[gh]/.test(san) && !san.includes("x")) flankEarly = true;
    }
    kingWalkSum += kingMoves;
    if (queenEarly) earlyQueen++;
    if (flankEarly) flankPawn++;
    if (castleSide) {
      castled++;
      if (castleSide === "long") longCastles++;
    }
    if (g.moves.length >= 40) {
      longGames++;
      inc(castling, castleSide || "none");
      if (!castleSide) noCastleLong++;
    }

    // Clock habits (live games only).
    if (g.clocks && g.timeClass !== "daily" && g.moves.length >= 20) {
      const total = g.baseSec + g.incSec * Math.ceil(g.moves.length / 2);
      let spentTotal = 0;
      for (let i = ownParity; i < g.moves.length; i += 2) {
        const before = i >= 2 ? g.clocks[i - 2] : g.baseSec;
        const spent = Math.max(0, before - g.clocks[i] + g.incSec);
        spentTotal += spent;
        if (i >= 4) {
          timedMoves++;
          if (spent <= 0.1) premoves++;
        }
      }
      if (total > 0) clockUse.push(Math.min(1, spentTotal / total));
    }

    if (g.result === "draw") draws++;
    else if (g.result === "win") { wins++; inc(winEnds, g.end); }
    else { losses++; inc(lossEnds, g.end); }
  }

  // Sessions: a gap of more than 30 minutes between games starts a new one.
  let sessions = n ? 1 : 0;
  let quickAfterLoss = 0, lossesWithNext = 0;
  for (let i = 1; i < n; i++) {
    const gap = sorted[i].startAt - sorted[i - 1].endAt;
    if (gap > 30 * 60_000) sessions++;
    if (sorted[i - 1].result === "loss") {
      lossesWithNext++;
      if (gap <= 3 * 60_000) quickAfterLoss++;
    }
  }

  const openingDist = normalise(openAll);
  const share = (k: string, m: Record<string, number>) => (normalise(m)[k] ?? 0);
  const fmt = normalise(formats);
  const pieceDist = normalise(pieces);
  const mostCommonLine = (color: string, key: string) => {
    const best = Object.entries(lineCounts[`${color}:${key}`] ?? {}).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0].split(" ") : undefined;
  };
  const top = (m: Record<string, number>, color: "white" | "black") =>
    Object.entries(normalise(m)).filter(([k]) => k !== "unknown")
      .sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([k, s]) => ({ name: openingNames[k], share: s, line: mostCommonLine(color, k) }));

  return {
    games: n,
    scalars: {
      nightShare: night / n,
      morningShare: morning / n,
      weekendShare: weekend / n,
      gamesPerDay: n / Math.max(1, days.size),
      sessionLength: n / Math.max(1, sessions),
      bulletShare: fmt.bullet ?? 0,
      rapidShare: (fmt.rapid ?? 0) + (fmt.daily ?? 0),
      clockUse: mean(clockUse),
      premoveRate: timedMoves ? premoves / timedMoves : 0,
      loyalty: Object.values(openingDist).reduce((a, p) => a + p * p, 0),
      e4Share: share("e4", firstMove),
      kingWalk: kingWalkSum / n,
      earlyQueen: earlyQueen / n,
      flankPawn: flankPawn / n,
      longCastle: castled ? longCastles / castled : 0,
      noCastle: longGames ? noCastleLong / longGames : 0,
      captureRate: ownMovesTotal ? captures / ownMovesTotal : 0,
      checkRate: ownMovesTotal ? checks / ownMovesTotal : 0,
      avgLength: ownMovesTotal / n,
      drawRate: draws / n,
      flagWins: wins ? (winEnds.timeout ?? 0) / wins : 0,
      mateWins: wins ? (winEnds.mate ?? 0) / wins : 0,
      resignRate: losses ? (lossEnds.resign ?? 0) / losses : 0,
      playAfterLoss: lossesWithNext ? quickAfterLoss / lossesWithNext : 0,
    },
    dists: {
      hours: normalise(hours),
      formats: fmt,
      firstMove: normalise(firstMove),
      vsE4: normalise(vsE4),
      openingsWhite: normalise(openW),
      openingsBlack: normalise(openB),
      castling: normalise(castling),
      pieces: pieceDist,
      winEnds: normalise(winEnds),
      lossEnds: normalise(lossEnds),
    },
    facts: {
      peakHour: hourly.indexOf(Math.max(...hourly)),
      // Pawns and the king move most for everyone, so "favourite" means among N, B, R, Q.
      favouritePiece: PIECE_NAMES[Object.entries(pieceDist).filter(([p]) => "NBRQ".includes(p)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N"],
      topWhite: top(openW, "white"),
      topBlack: top(openB, "black"),
      openingNames,
    },
  };
}
