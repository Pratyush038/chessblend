import { Game, PlayerInfo, PlayerRef } from "../types";
import { fetchChessComGames, fetchChessComPlayer } from "./chesscom";
import { fetchLichessGames, fetchLichessPlayer } from "./lichess";

// Latest games, up to 12 months back. Active players hit the game cap within a few months
// (fetching stops there), casual players get a full year so they still have enough games.
export const WINDOW_DAYS = 365;
export const MAX_GAMES = { chesscom: 1500, lichess: 500 } as const; // Lichess anon export is ~20 games/s

export async function fetchPlayer(
  ref: PlayerRef,
  opts: { windowDays?: number; maxGames?: number } = {},
): Promise<{ info: PlayerInfo; games: Game[] }> {
  const since = Date.now() - (opts.windowDays ?? WINDOW_DAYS) * 86400_000;
  const max = opts.maxGames ?? MAX_GAMES[ref.platform];
  if (ref.platform === "chesscom") {
    const info = await fetchChessComPlayer(ref.username);
    return { info, games: await fetchChessComGames(info.username, since, max) };
  }
  const info = await fetchLichessPlayer(ref.username);
  return { info, games: await fetchLichessGames(info.username, since, max) };
}
