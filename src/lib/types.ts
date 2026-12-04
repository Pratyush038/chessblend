export type Platform = "chesscom" | "lichess";
export type TimeClass = "bullet" | "blitz" | "rapid" | "daily";
export type Result = "win" | "loss" | "draw";
export type EndReason = "mate" | "resign" | "timeout" | "abandon" | "draw";
export type Color = "white" | "black";

/** One standard-chess game, normalised across platforms, from the player's point of view. */
export interface Game {
  platform: Platform;
  id: string;
  startAt: number; // ms epoch (UTC)
  endAt: number; // ms epoch (UTC)
  timeClass: TimeClass;
  color: Color;
  result: Result;
  end: EndReason;
  myRating: number;
  oppRating: number;
  opponent: string;
  opening: string; // opening family, e.g. "Scandinavian Defense"
  moves: string[]; // SAN, both sides
  clocks?: number[]; // seconds left after each ply, both sides
  baseSec: number;
  incSec: number;
  url?: string; // link to the game on Chess.com / Lichess
}

export interface PlayerRef {
  platform: Platform;
  username: string;
}

export interface PlayerInfo extends PlayerRef {
  displayName: string;
  avatar?: string;
  country?: string; // ISO-2
  utcOffset: number; // hours, approximated from country
}

export class PlayerNotFoundError extends Error {
  constructor(public ref: PlayerRef) {
    super(`${ref.username} not found on ${ref.platform === "chesscom" ? "Chess.com" : "Lichess"}`);
  }
}
