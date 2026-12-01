import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MatchStory from "@/components/MatchStory";
import { getMatchRecord } from "@/lib/blend-service";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = await getMatchRecord((await params).id);
  if (!r) return { title: "ChessBlend" };
  const title = `${r.player.username} plays like ${r.top[0].name} | ChessBlend`;
  const description = "Which grandmaster or chess creator plays like you? Find out on ChessBlend.";
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default async function Page({ params }: Params) {
  const r = await getMatchRecord((await params).id);
  if (!r) notFound();
  return <MatchStory record={r} />;
}
