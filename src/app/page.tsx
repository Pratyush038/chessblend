import Home from "@/components/Home";
import { MASTER_COUNT, parseRef } from "@/lib/blend-service";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const invite = typeof sp.with === "string" ? parseRef(sp.with) : null;
  const mode = sp.mode === "master" ? "master" : "blend";
  return <Home invite={invite} initialMode={invite ? "blend" : mode} masterCount={MASTER_COUNT} />;
}
