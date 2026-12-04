import { after, NextRequest, NextResponse } from "next/server";
import { badRequest, errorResponse } from "@/lib/api-errors";
import { createBlend, parseRef } from "@/lib/blend-service";
import { backfillRivalry } from "@/lib/rivalry";

export const runtime = "nodejs";
// Lichess exports can take ~25s for very active players, and a Chess.com pair's full head-to-head
// history keeps downloading in the background (after the response) for up to 4 minutes.
export const maxDuration = 300;

/** POST /api/blend {"a": "chesscom:prats_3", "b": "lichess:EricRosen"} -> {"id": "..."} */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const a = parseRef(body.a ?? null);
  const b = parseRef(body.b ?? null);
  if (!a || !b) return badRequest("Enter two valid usernames");
  if (a.platform === b.platform && a.username.toLowerCase() === b.username.toLowerCase()) {
    return badRequest("Pick two different players");
  }
  if (a.platform === "chesscom" && b.platform === "chesscom") {
    // Start the full head-to-head download now, alongside the normal fetch: it has the loading
    // screen plus the first few story slides to finish. after() keeps it running past the response.
    after(backfillRivalry(a.username, b.username));
  }
  try {
    const record = await createBlend(a, b);
    return NextResponse.json({ id: record.id });
  } catch (e) {
    return errorResponse(e);
  }
}
