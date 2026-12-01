import { NextResponse } from "next/server";
import { NotEnoughGamesError } from "./blend-service";
import { PlayerNotFoundError } from "./types";

/** Map service errors to user-facing JSON responses. */
export function errorResponse(e: unknown): NextResponse {
  if (e instanceof PlayerNotFoundError) return NextResponse.json({ error: e.message }, { status: 404 });
  if (e instanceof NotEnoughGamesError) return NextResponse.json({ error: e.message }, { status: 422 });
  console.error("[api] failed", e);
  return NextResponse.json({ error: "Couldn't reach Chess.com or Lichess. Try again in a minute." }, { status: 502 });
}

export const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 });
