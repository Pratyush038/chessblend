import { openingFromChessComUrl } from "../openings";
import { utcOffsetForCountry } from "../timezone";
import { EndReason, Game, PlayerInfo, PlayerNotFoundError, Result, TimeClass } from "../types";
import { getJson } from "./http";

const API = "https://api.chess.com/pub/player";

interface CcSide { username: string; rating: number; result: string }
interface CcGame {
  url: string; uuid: string; pgn?: string; time_control: string; time_class: string;
  rules: string; end_time: number; eco?: string; initial_setup?: string;
  white: CcSide; black: CcSide;
}

const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);
const STANDARD_START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";

export async function fetchChessComPlayer(username: string): Promise<PlayerInfo> {
  const p = await getJson<{ username: string; name?: string; avatar?: string; country?: string }>(
    `${API}/${encodeURIComponent(username.toLowerCase())}`,
  );
  if (!p) throw new PlayerNotFoundError({ platform: "chesscom", username });
  const country = p.country?.split("/").pop();
  return {
    platform: "chesscom",
    // Chess.com returns lowercase usernames; keep the user's own capitalisation when it matches.
    username: username.toLowerCase() === p.username.toLowerCase() ? username : p.username,
    displayName: username.toLowerCase() === p.username.toLowerCase() ? username : p.username,
    avatar: p.avatar,
    country,
    utcOffset: utcOffsetForCountry(country),
  };
}

/** Monthly archives are the only bulk endpoint; fetch just the months that overlap the window. */
export async function fetchChessComGames(username: string, sinceMs: number, maxGames: number): Promise<Game[]> {
  const me = username.toLowerCase();
  const list = await getJson<{ archives: string[] }>(`${API}/${encodeURIComponent(me)}/games/archives`);
  if (!list) throw new PlayerNotFoundError({ platform: "chesscom", username });
  const since = new Date(sinceMs);
  const firstMonth = since.getUTCFullYear() * 12 + since.getUTCMonth();
  const months = list.archives.filter((u) => {
    const [y, m] = u.split("/").slice(-2).map(Number);
    return y * 12 + (m - 1) >= firstMonth;
  });
  // Serial on purpose: Chess.com rate-limits parallel requests from one client.
  const games: Game[] = [];
  for (const url of months.reverse()) {
    const data = await getJson<{ games: CcGame[] }>(url);
    for (const g of data?.games ?? []) {
      const parsed = parseGame(g, me);
      if (parsed && parsed.endAt >= sinceMs) games.push(parsed);
    }
    if (games.length >= maxGames) break;
  }
  return games.sort((a, b) => b.endAt - a.endAt).slice(0, maxGames);
}

/** URLs of every monthly archive for a player, oldest first. Null if the player doesn't exist. */
export async function fetchChessComArchives(username: string): Promise<string[] | null> {
  const list = await getJson<{ archives: string[] }>(`${API}/${encodeURIComponent(username.toLowerCase())}/games/archives`);
  return list?.archives ?? null;
}

/**
 * One month of `username`'s games against `opponent` (filtered before parsing PGNs). Variant games
 * (Chess960, crazyhouse...) only count towards `variants`, since Chess.com's own head-to-head
 * record includes them but our move stats can't use them.
 */
export async function fetchChessComMonthVs(url: string, username: string, opponent: string): Promise<{ games: Game[]; variants: Result[] }> {
  const me = username.toLowerCase(), opp = opponent.toLowerCase();
  const data = await getJson<{ games: CcGame[] }>(url);
  const games: Game[] = [];
  const variants: Result[] = [];
  for (const g of data?.games ?? []) {
    const w = g.white.username.toLowerCase(), b = g.black.username.toLowerCase();
    if (!((w === me && b === opp) || (w === opp && b === me))) continue;
    const parsed = parseGame(g, me);
    if (parsed) games.push(parsed);
    else {
      const mine = w === me ? g.white : g.black;
      variants.push(mine.result === "win" ? "win" : DRAWS.has(mine.result) ? "draw" : "loss");
    }
  }
  return { games, variants };
}

function parseGame(g: CcGame, me: string): Game | null {
  if (g.rules !== "chess" || !g.pgn) return null;
  if (g.initial_setup && !g.initial_setup.startsWith(STANDARD_START)) return null;
  const color = g.white.username.toLowerCase() === me ? "white" : "black";
  const mine = g[color];
  const theirs = color === "white" ? g.black : g.white;

  let result: Result;
  let end: EndReason;
  if (mine.result === "win") {
    result = "win";
    end = endFromLoserCode(theirs.result);
  } else if (DRAWS.has(mine.result)) {
    result = "draw";
    end = "draw";
  } else {
    result = "loss";
    end = endFromLoserCode(mine.result);
  }

  const { moves, clocks } = parsePgnMoves(g.pgn);
  const [base, inc] = parseTimeControl(g.time_control);
  const endAt = g.end_time * 1000;
  const startAt = parsePgnStart(g.pgn) ?? endAt;

  return {
    platform: "chesscom",
    id: g.uuid,
    startAt,
    endAt,
    timeClass: (["bullet", "blitz", "rapid", "daily"].includes(g.time_class) ? g.time_class : "rapid") as TimeClass,
    color,
    result,
    end,
    myRating: mine.rating,
    oppRating: theirs.rating,
    opponent: theirs.username,
    opening: openingFromChessComUrl(g.eco),
    moves,
    clocks: clocks.length === moves.length ? clocks : undefined,
    baseSec: base,
    incSec: inc,
    url: g.url,
  };
}

function endFromLoserCode(code: string): EndReason {
  if (code === "checkmated") return "mate";
  if (code === "timeout") return "timeout";
  if (code === "abandoned") return "abandon";
  return "resign"; // "resigned", "lose", etc.
}

function parseTimeControl(tc: string): [number, number] {
  if (tc.includes("/")) return [Number(tc.split("/")[1]) || 86400, 0]; // daily: "1/86400"
  const [base, inc] = tc.split("+").map(Number);
  return [base || 0, inc || 0];
}

function parsePgnStart(pgn: string): number | null {
  const d = pgn.match(/\[UTCDate "(\d{4})\.(\d{2})\.(\d{2})"\]/);
  const t = pgn.match(/\[UTCTime "(\d{2}):(\d{2}):(\d{2})"\]/);
  if (!d || !t) return null;
  return Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2], +t[3]);
}

/** Extract SAN moves and the clock after each one from Chess.com's annotated PGN. */
export function parsePgnMoves(pgn: string): { moves: string[]; clocks: number[] } {
  // Headers end at the first blank line; "]" also appears inside clock comments, so don't search for it.
  const body = pgn.split(/\r?\n\r?\n/).slice(1).join(" ");
  const moves: string[] = [];
  const clocks: number[] = [];
  const re = /\{\[%clk (\d+):(\d+):([\d.]+)\]\}|\{[^}]*\}|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    if (m[1] !== undefined) {
      clocks[moves.length - 1] = +m[1] * 3600 + +m[2] * 60 + +m[3];
    } else if (m[4]) {
      const tok = m[4].replace(/^\d+\.(\.\.)?/, "");
      if (!tok || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok) || /^\d+\.+$/.test(m[4])) continue;
      moves.push(tok);
    }
  }
  return { moves, clocks };
}
