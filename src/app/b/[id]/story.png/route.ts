import { getBlendRecord, refreshRivalry } from "@/lib/blend-service";
import { notFoundImage, renderShareImage } from "@/lib/share-image";

export const runtime = "nodejs";

/** 1080x1920 image for Instagram/WhatsApp stories. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const stored = await getBlendRecord((await params).id);
  const r = stored && (await refreshRivalry(stored));
  return r ? renderShareImage(r, "story") : notFoundImage("story");
}
