import { NextResponse } from "next/server";
import { getBlendRecord, refreshRivalry } from "@/lib/blend-service";

export const runtime = "nodejs";

/** GET /api/blend/<id>/rivalry -> {pending, together}. Polled by the story while the full history downloads. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const stored = await getBlendRecord((await params).id);
  if (!stored) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const r = await refreshRivalry(stored);
  return NextResponse.json({ pending: !!r.rivalryPending, together: r.together, personality: r.personality });
}
