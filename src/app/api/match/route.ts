import { NextRequest, NextResponse } from "next/server";
import { badRequest, errorResponse } from "@/lib/api-errors";
import { createMatch, parseRef } from "@/lib/blend-service";

export const runtime = "nodejs";
export const maxDuration = 60;

/** POST /api/match {"a": "chesscom:prats_3"} -> {"id": "..."} */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const a = parseRef(body.a ?? null);
  if (!a) return badRequest("Enter a valid username");
  try {
    const record = await createMatch(a);
    return NextResponse.json({ id: record.id });
  } catch (e) {
    return errorResponse(e);
  }
}
