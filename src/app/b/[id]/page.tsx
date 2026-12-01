import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlendStory from "@/components/BlendStory";
import { getBlendRecord } from "@/lib/blend-service";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = await getBlendRecord((await params).id);
  if (!r) return { title: "ChessBlend" };
  const [a, b] = r.players;
  const title = `${a.username} × ${b.username}: ${r.score}% | ChessBlend`;
  const description = `${r.personality.name}. How well does your chess blend with your friends'?`;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default async function Page({ params }: Params) {
  const r = await getBlendRecord((await params).id);
  if (!r) notFound();
  return <BlendStory record={r} />;
}
