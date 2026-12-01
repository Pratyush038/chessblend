import { NextRequest, NextResponse } from "next/server";
import { blendPlayers, NotEnoughGamesError, parseRef } from "@/lib/blend-service";
import { PlayerNotFoundError } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60; // Lichess exports can take ~25s for very active players

/** GET /api/blend?a=chesscom:prats_3&b=lichess:EricRosen */
export async function GET(req: NextRequest) {
  const a = parseRef(req.nextUrl.searchParams.get("a"));
  const b = parseRef(req.nextUrl.searchParams.get("b"));
  if (!a || !b) {
    return NextResponse.json({ error: "Use ?a=chesscom:username&b=lichess:username" }, { status: 400 });
  }
  if (a.platform === b.platform && a.username.toLowerCase() === b.username.toLowerCase()) {
    return NextResponse.json({ error: "Pick two different players" }, { status: 400 });
  }
  try {
    return NextResponse.json(await blendPlayers(a, b));
  } catch (e) {
    if (e instanceof PlayerNotFoundError) return NextResponse.json({ error: e.message }, { status: 404 });
    if (e instanceof NotEnoughGamesError) return NextResponse.json({ error: e.message }, { status: 422 });
    console.error("blend failed", e);
    return NextResponse.json({ error: "Couldn't reach Chess.com or Lichess. Try again in a minute." }, { status: 502 });
  }
}
