import { getMatchRecord } from "@/lib/blend-service";
import { notFoundImage, renderShareImage } from "@/lib/share-image";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "ChessBlend result";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const r = await getMatchRecord((await params).id);
  return r ? renderShareImage(r, "og") : notFoundImage("og");
}
