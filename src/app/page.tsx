"use client";

import { FormEvent, useState } from "react";
import type { BlendResponse, PlayerSummary } from "@/lib/blend-service";
import type { Platform } from "@/lib/types";

interface Side { platform: Platform; username: string }

const CELEBS: Side[] = [
  { platform: "chesscom", username: "Hikaru" },
  { platform: "chesscom", username: "GothamChess" },
  { platform: "lichess", username: "EricRosen" },
];

function PlayerInput({ label, value, onChange }: { label: string; value: Side; onChange: (s: Side) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs uppercase tracking-widest text-white/50">{label}</span>
      <div className="flex rounded-xl bg-white/5 p-1 text-sm">
        {(["chesscom", "lichess"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange({ ...value, platform: p })}
            className={`flex-1 rounded-lg px-3 py-1.5 ${value.platform === p ? "bg-white text-black" : "text-white/60"}`}
          >
            {p === "chesscom" ? "Chess.com" : "Lichess"}
          </button>
        ))}
      </div>
      <input
        value={value.username}
        onChange={(e) => onChange({ ...value, username: e.target.value.trim() })}
        placeholder="username"
        aria-label={`${label} username`}
        className="rounded-xl bg-white/5 px-4 py-3 outline-none ring-1 ring-white/10 focus:ring-white/60"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

function PlayerCard({ p }: { p: PlayerSummary }) {
  const main = Object.entries(p.formats).sort((a, b) => b[1] - a[1])[0];
  return (
    <div className="min-w-0 flex-1 rounded-2xl bg-white/5 p-4 text-sm">
      <div className="truncate text-base font-semibold">{p.username}</div>
      <div className="mb-2 text-white/40">{p.platform === "chesscom" ? "Chess.com" : "Lichess"} · {p.games} games</div>
      <div className="text-white/70">Mostly {main?.[0]} ({pct(main?.[1] ?? 0)})</div>
      <div className="text-white/70">Peak hour {hourLabel(p.peakHour)}</div>
      <div className="text-white/70">Favourite piece: {p.favouritePiece}</div>
      {p.topWhite[0] && <div className="truncate text-white/70">White: {p.topWhite[0].name}</div>}
      {p.topBlack[0] && <div className="truncate text-white/70">Black: {p.topBlack[0].name}</div>}
    </div>
  );
}

export default function Home() {
  const [a, setA] = useState<Side>({ platform: "chesscom", username: "" });
  const [b, setB] = useState<Side>({ platform: "chesscom", username: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BlendResponse | null>(null);

  async function run(x: Side, y: Side) {
    if (!x.username || !y.username) return setError("Enter both usernames");
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const qs = new URLSearchParams({ a: `${x.platform}:${x.username}`, b: `${y.platform}:${y.username}` });
      const res = await fetch(`/api/blend?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      setResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(a, b);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="bg-gradient-to-r from-white to-neutral-500 bg-clip-text text-4xl font-black text-transparent">
          ChessBlend
        </h1>
        <p className="mt-1 text-white/60">How chess-compatible are you two?</p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-3xl bg-white/[0.03] p-5 ring-1 ring-white/10">
        <PlayerInput label="You" value={a} onChange={setA} />
        <PlayerInput label="Your friend" value={b} onChange={setB} />
        <button
          disabled={loading}
          className="rounded-xl bg-gradient-to-r from-white to-neutral-400 py-3 font-semibold text-black disabled:opacity-50"
        >
          {loading ? "Blending… (Lichess players can take ~20s)" : "Blend"}
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
          No friend handy? Blend with
          {CELEBS.map((c) => (
            <button
              key={c.username}
              type="button"
              disabled={loading}
              onClick={() => { setB(c); run(a, c); }}
              className="rounded-full bg-white/10 px-3 py-1 text-white/80 hover:bg-white/20"
            >
              {c.username}
            </button>
          ))}
        </div>
      </form>

      {error && <div className="rounded-xl bg-white/5 p-4 text-white/80 ring-1 ring-white/20">{error}</div>}

      {result && (
        <section className="flex flex-col gap-5">
          <div className="rounded-3xl bg-gradient-to-br from-neutral-700/60 via-neutral-900 to-black p-6 text-center ring-1 ring-white/10">
            <div className="text-sm uppercase tracking-widest text-white/60">
              {result.players[0].username} × {result.players[1].username}
            </div>
            <div className="my-2 text-7xl font-black tabular-nums">{result.score}%</div>
            <div className="text-xl font-bold">{result.personality.name}</div>
            <div className="mt-1 text-white/70">{result.personality.tagline}</div>
            <div className="mt-3 text-xs text-white/40">
              More compatible than {Math.round(result.percentile * 100)}% of random pairs
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 p-4">
            {result.categories.map((c) => (
              <div key={c.key} className="mb-2 last:mb-0">
                <div className="flex justify-between text-sm"><span>{c.label}</span><span className="text-white/60">{c.score}%</span></div>
                <div className="h-2 rounded-full bg-white/10">
                  <div className="h-2 rounded-full bg-gradient-to-r from-neutral-500 to-white" style={{ width: `${c.score}%` }} />
                </div>
              </div>
            ))}
          </div>

          {(result.shared.length > 0 || result.sharedOpenings.length > 0) && (
            <div className="rounded-2xl bg-white/5 p-4">
              <h2 className="mb-2 font-semibold">What you share</h2>
              <ul className="flex flex-col gap-2 text-white/80">
                {result.sharedOpenings.map((o) => (
                  <li key={o.color + o.name}>
                    You both play the <b>{o.name}</b> as {o.color} ({pct(o.shareA)} vs {pct(o.shareB)} of those games)
                  </li>
                ))}
                {result.shared.map((s) => <li key={s.trait}>{s.text}</li>)}
              </ul>
            </div>
          )}

          {result.opposites.length > 0 && (
            <div className="rounded-2xl bg-white/5 p-4">
              <h2 className="mb-2 font-semibold">Opposites attract</h2>
              <ul className="flex flex-col gap-2 text-white/80">
                {result.opposites.map((s) => <li key={s.trait}>{s.text}</li>)}
              </ul>
            </div>
          )}

          <div className="flex gap-3">
            <PlayerCard p={result.players[0]} />
            <PlayerCard p={result.players[1]} />
          </div>
        </section>
      )}

      <footer className="mt-auto pt-8 text-center text-xs text-white/30">
        Uses each player&apos;s latest public games from the past 12 months. Not affiliated with Chess.com or Lichess.
      </footer>
    </main>
  );
}
