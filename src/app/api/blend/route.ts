import { NextRequest, NextResponse } from "next/server";
import { badRequest, errorResponse } from "@/lib/api-errors";
import { createBlend, parseRef } from "@/lib/blend-service";

export const runtime = "nodejs";
export const maxDuration = 60; // Lichess exports can take ~25s for very active players

/** POST /api/blend {"a": "chesscom:prats_3", "b": "lichess:EricRosen"} -> {"id": "..."} */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const a = parseRef(body.a ?? null);
  const b = parseRef(body.b ?? null);
  if (!a || !b) return badRequest("Enter two valid usernames");
  if (a.platform === b.platform && a.username.toLowerCase() === b.username.toLowerCase()) {
    return badRequest("Pick two different players");
  }
  try {
    const record = await createBlend(a, b);
    return NextResponse.json({ id: record.id });
  } catch (e) {
    return errorResponse(e);
  }
}
