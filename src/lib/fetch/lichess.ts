import { openingFamily } from "../openings";
import { utcOffsetForCountry } from "../timezone";
import { EndReason, Game, PlayerInfo, PlayerNotFoundError, Result, TimeClass } from "../types";
import { getJson, USER_AGENT } from "./http";

const API = "https://lichess.org/api";

interface LiPlayer { user?: { name: string; id: string }; rating?: number; aiLevel?: number }
interface LiGame {
  id: string; variant: string; speed: string; status: string; winner?: "white" | "black";
  createdAt: number; lastMoveAt: number; moves?: string; clocks?: number[];
  clock?: { initial: number; increment: number }; daysPerTurn?: number;
  opening?: { name: string }; players: { white: LiPlayer; black: LiPlayer };
}

const SPEED: Record<string, TimeClass> = {
  ultraBullet: "bullet", bullet: "bullet", blitz: "blitz", rapid: "rapid", classical: "rapid", correspondence: "daily",
};

export async function fetchLichessPlayer(username: string): Promise<PlayerInfo> {
  const u = await getJson<{ id: string; username: string; disabled?: boolean; profile?: { flag?: string; country?: string } }>(
    `${API}/user/${encodeURIComponent(username)}`,
  );
  if (!u || u.disabled) throw new PlayerNotFoundError({ platform: "lichess", username });
  const flag = u.profile?.flag ?? u.profile?.country;
  const country = flag && /^[A-Za-z]{2}$/.test(flag) ? flag.toUpperCase() : undefined;
  return { platform: "lichess", username: u.username, displayName: u.username, country, utcOffset: utcOffsetForCountry(country) };
}

/**
 * Anonymous exports stream ~20 games/s, so maxGames directly bounds the wait.
 * With `vs`, only games against that player are returned (all time when sinceMs is null).
 */
export async function fetchLichessGames(username: string, sinceMs: number | null, maxGames: number, vs?: string): Promise<Game[]> {
  const params = new URLSearchParams({ max: String(maxGames), moves: "true", clocks: "true", opening: "true", pgnInJson: "false" });
  if (sinceMs !== null) params.set("since", String(sinceMs));
  if (vs) params.set("vs", vs);
  const res = await fetch(`${API}/games/user/${encodeURIComponent(username)}?${params}`, {
    headers: { Accept: "application/x-ndjson", "User-Agent": USER_AGENT },
    cache: "no-store",
  });
  if (res.status === 404) throw new PlayerNotFoundError({ platform: "lichess", username });
  if (!res.ok) throw new Error(`Lichess HTTP ${res.status}`);
  const me = username.toLowerCase();
  const text = await res.text();
  const games: Game[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const g = parseGame(JSON.parse(line) as LiGame, me);
    if (g) games.push(g);
  }
  return games;
}

function parseGame(g: LiGame, me: string): Game | null {
  if (g.variant !== "standard" || !g.moves) return null;
  if (["created", "started", "aborted", "noStart", "unknownFinish", "cheat"].includes(g.status)) return null;
  const color = g.players.white.user?.id === me ? "white" : "black";
  const opp = color === "white" ? g.players.black : g.players.white;
  if (!opp.user) return null; // skip games vs the computer or anonymous players

  const result: Result = !g.winner ? "draw" : g.winner === color ? "win" : "loss";
  const end: EndReason =
    result === "draw" ? "draw"
    : g.status === "mate" ? "mate"
    : g.status === "outoftime" ? "timeout"
    : g.status === "timeout" ? "abandon" // "timeout" on Lichess means the opponent left
    : "resign";

  const moves = g.moves.split(" ");
  // Lichess sometimes appends one extra entry (the clock of the side that resigned or flagged).
  const clocks = g.clocks && g.clocks.length >= moves.length
    ? g.clocks.slice(0, moves.length).map((cs) => cs / 100)
    : undefined;
  const mine = color === "white" ? g.players.white : g.players.black;

  return {
    platform: "lichess",
    id: g.id,
    startAt: g.createdAt,
    endAt: g.lastMoveAt,
    timeClass: SPEED[g.speed] ?? "rapid",
    color,
    result,
    end,
    myRating: mine.rating ?? 0,
    oppRating: opp.rating ?? 0,
    opponent: opp.user.name,
    opening: g.opening ? openingFamily(g.opening.name) : "Unknown",
    moves,
    clocks,
    baseSec: g.clock?.initial ?? (g.daysPerTurn ?? 1) * 86400,
    incSec: g.clock?.increment ?? 0,
    url: `https://lichess.org/${g.id}`,
  };
}
