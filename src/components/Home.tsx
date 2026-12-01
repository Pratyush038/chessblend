"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import type { Platform, PlayerRef } from "@/lib/types";
import { rememberMine } from "./ShareBar";
import { Avatar, Logo, platformLabel } from "./ui";

type Mode = "blend" | "master";
interface Side { platform: Platform; username: string }

const SUGGESTED: Side[] = [
  { platform: "chesscom", username: "Hikaru" },
  { platform: "chesscom", username: "GothamChess" },
  { platform: "lichess", username: "EricRosen" },
];

const ME_KEY = "chessblend:me";

function loadMe(): Side | null {
  try {
    const v = JSON.parse(localStorage.getItem(ME_KEY) ?? "null");
    return v && (v.platform === "chesscom" || v.platform === "lichess") && typeof v.username === "string" ? v : null;
  } catch {
    return null;
  }
}

function saveMe(s: Side) {
  try {
    localStorage.setItem(ME_KEY, JSON.stringify(s));
  } catch {
    /* private mode: fine */
  }
}

function PlayerField({ label, value, onChange, autoFocus }: { label: string; value: Side; onChange: (s: Side) => void; autoFocus?: boolean }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="eyebrow text-ink">{label}</span>
      <div className="flex items-stretch gap-2 rounded-[22px] border border-line bg-white p-1.5 focus-within:border-accent/60 focus-within:shadow-[inset_0_0_0_2px_rgba(199,36,84,0.16)]">
        <div className="flex shrink-0 rounded-full bg-surface p-1 text-[0.8rem] font-semibold">
          {(["chesscom", "lichess"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ ...value, platform: p })}
              aria-pressed={value.platform === p}
              className={`rounded-full px-3 py-1.5 transition ${value.platform === p ? "bg-white text-accent-dark shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:text-ink"}`}
            >
              {platformLabel(p)}
            </button>
          ))}
        </div>
        <input
          value={value.username}
          onChange={(e) => onChange({ ...value, username: e.target.value.trim() })}
          placeholder="username"
          className="min-w-0 flex-1 bg-transparent px-2 text-[1.05rem] text-ink outline-none placeholder:text-muted/50"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
        />
      </div>
    </label>
  );
}

function loadingLines(mode: Mode, sides: Side[]): string[] {
  const lichess = sides.some((s) => s.platform === "lichess");
  const names = sides.map((s) => s.username);
  return [
    `Fetching games for ${names.join(" and ")}`,
    "Reading up to a year of games",
    lichess ? "Lichess sends games slowly, about 20 seconds for a busy player" : "Counting openings, clocks and checkmates",
    mode === "master" ? "Comparing you with every master" : "Comparing your habits",
    "Almost there",
  ];
}

export default function Home({ invite, initialMode, masterCount }: { invite: PlayerRef | null; initialMode: Mode; masterCount: number }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [me, setMe] = useState<Side>({ platform: "chesscom", username: "" });
  const [friend, setFriend] = useState<Side>(invite ?? { platform: "chesscom", username: "" });
  const [loading, setLoading] = useState(false);
  const [line, setLine] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadMe();
    // Opening someone's invite link on their own device shouldn't prefill them as "you".
    const isInviter = invite && saved && saved.platform === invite.platform && saved.username.toLowerCase() === invite.username.toLowerCase();
    if (saved && !isInviter) setMe(saved);
  }, [invite]);

  useEffect(() => {
    if (!loading) return;
    setLine(0);
    const t = setInterval(() => setLine((l) => l + 1), 4500);
    return () => clearInterval(t);
  }, [loading]);

  const sides = mode === "blend" ? [me, friend] : [me];
  const ready = sides.every((s) => s.username.length >= 2) && !loading;
  const lines = loadingLines(mode, sides);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setLoading(true);
    setError(null);
    saveMe(me);
    try {
      const body = mode === "blend"
        ? { a: `${me.platform}:${me.username}`, b: `${friend.platform}:${friend.username}` }
        : { a: `${me.platform}:${me.username}` };
      const res = await fetch(mode === "blend" ? "/api/blend" : "/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      rememberMine(data.id);
      router.push(mode === "blend" ? `/b/${data.id}` : `/m/${data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1120px] flex-col px-4 pb-10 pt-4">
      <nav className="flex items-center justify-between rounded-[40px] border border-line/85 bg-white/85 px-4 py-2.5 shadow-[0_24px_54px_rgba(96,18,42,0.12)] backdrop-blur">
        <Logo />
        <div className="flex gap-1">
          {(["blend", "master"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(null); }}
              className={`rounded-full border px-3 py-2 text-sm font-semibold transition ${mode === m ? "border-line bg-surface text-accent-dark shadow-[inset_0_0_0_2px_rgba(199,36,84,0.16)]" : "border-transparent text-muted hover:text-ink"}`}
            >
              {m === "blend" ? "Blend" : "Masters"}
            </button>
          ))}
        </div>
      </nav>

      <section className="mx-auto mt-8 w-full max-w-[640px] sm:mt-20">
        {invite && mode === "blend" ? (
          <div className="rise mb-6 flex items-center gap-3 rounded-[22px] border border-line bg-white/80 p-3 pr-4">
            <Avatar name={invite.username} size={40} />
            <p className="text-[0.95rem] text-muted">
              <strong className="font-semibold text-ink">{invite.username}</strong> wants to blend with you. Enter your username to see how your chess lines up.
            </p>
          </div>
        ) : null}

        <p className="eyebrow rise text-ink">For Chess.com and Lichess</p>
        <h1 className="display rise rise-1 mt-3 max-w-[16ch] text-[clamp(2.65rem,7vw,4.65rem)] font-normal leading-none text-ink">
          {mode === "blend" ? "How well does your chess blend?" : "Which master plays like you?"}
        </h1>
        <p className={`rise rise-2 mt-4 max-w-[52ch] text-[1.125rem] leading-7 text-muted ${invite && mode === "blend" ? "hidden sm:block" : ""}`}>
          {mode === "blend"
            ? "Compare your games with a friend's: when you play, how fast, which openings, your habits on the board and how your games end. You get a score, the things you share and a story to send them."
            : `We compare your last year of games with ${masterCount} grandmasters and chess creators and find the one whose habits are closest to yours.`}
        </p>

        <form onSubmit={submit} className="rise rise-3 mt-8 flex flex-col gap-5 rounded-[32px] border border-line bg-white/70 p-5 shadow-[0_24px_54px_rgba(96,18,42,0.08)] sm:p-6">
          <PlayerField label="You" value={me} onChange={setMe} autoFocus={!!invite} />
          {mode === "blend" && (
            <>
              <PlayerField label={invite ? "Blending with" : "Your friend"} value={friend} onChange={setFriend} />
              {!invite && (
                <div className="-mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted">No friend handy? Try</span>
                  {SUGGESTED.map((s) => (
                    <button
                      key={s.username}
                      type="button"
                      onClick={() => setFriend(s)}
                      className="rounded-full border border-line bg-white px-3 py-1 font-medium text-ink transition hover:border-accent/50 hover:text-accent-dark"
                    >
                      {s.username}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <button
            disabled={!ready}
            className="mt-1 rounded-full bg-ink px-6 py-4 text-[1.02rem] font-semibold text-white transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Working on it" : mode === "blend" ? "Blend" : "Find my master"}
          </button>

          {loading && (
            <div className="flex items-center gap-3" aria-live="polite">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent" />
              <p key={line} className="rise text-sm text-muted">{lines[Math.min(line, lines.length - 1)]}</p>
            </div>
          )}
          {error && <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-accent-dark">{error}</p>}
        </form>

        <p className="mt-6 text-sm leading-6 text-muted">
          Uses each player&apos;s public games from the past 12 months (up to 1,500 on Chess.com and 500 on Lichess). Nothing to sign in to.
        </p>
      </section>
    </main>
  );
}
