"use client";

import { useEffect, useState } from "react";
import type { BlendRecord, PlayerSummary } from "@/lib/blend-service";
import { CategoryBars, HoursChart, Legend, PairedBars, SyncBadge } from "./charts";
import ShareBar, { isMine } from "./ShareBar";
import Story, { Slide } from "./Story";
import { Avatar, platformLabel } from "./ui";

const FORMATS = ["bullet", "blitz", "rapid", "daily"] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
const mainFormat = (p: PlayerSummary) => Object.entries(p.formats).sort((x, y) => y[1] - x[1])[0]?.[0] ?? "blitz";
const circDist = (a: number, b: number) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));

function Eyebrow({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`eyebrow rise ${dark ? "text-white/70" : "text-ink"}`}>{children}</p>;
}

function Headline({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return <h2 className={`display rise rise-1 mt-3 text-[2.15rem] font-normal leading-[1.05] ${dark ? "text-white" : "text-ink"}`}>{children}</h2>;
}

/** Text for one person: "You" for the creator, their username for everyone else. */
function useNames(r: BlendRecord) {
  const [mine, setMine] = useState<boolean | null>(null);
  useEffect(() => setMine(isMine(r.id)), [r.id]);
  const [a, b] = r.players;
  return {
    ready: mine !== null,
    mine: !!mine,
    a: mine ? "You" : a.username,
    aLower: mine ? "you" : a.username,
    aPoss: mine ? "Your" : `${a.username}'s`,
    b: b.username,
    pair: mine ? `You and ${b.username}` : `${a.username} and ${b.username}`,
  };
}

export default function BlendStory({ record: r }: { record: BlendRecord }) {
  const n = useNames(r);
  if (!n.ready) return <main className="min-h-dvh" />;
  const [A, B] = r.players;
  const cat = Object.fromEntries(r.categories.map((c) => [c.key, c.score])) as Record<string, number>;
  const text = (i: { text: string; third: string }) => (n.mine ? i.text : i.third);

  const slides: Slide[] = [];

  slides.push({
    key: "intro",
    seconds: 5,
    content: (
      <div className="relative flex flex-1 flex-col justify-center">
        <div className="rise flex items-center">
          <Avatar src={A.avatar} name={A.username} size={96} ring />
          <div className="-ml-5"><Avatar src={B.avatar} name={B.username} size={96} ring /></div>
        </div>
        <Eyebrow>A ChessBlend</Eyebrow>
        <h1 className="display rise rise-1 mt-3 text-[3rem] font-normal leading-none">
          {n.mine ? "You" : A.username} <span className="text-accent">×</span> {B.username}
        </h1>
        <p className="rise rise-2 mt-5 max-w-[30ch] text-[1.05rem] leading-7 text-muted">
          {A.platform === B.platform
            ? `${(A.games + B.games).toLocaleString()} games from ${platformLabel(A.platform)}.`
            : `${A.games.toLocaleString()} games on ${platformLabel(A.platform)} and ${B.games.toLocaleString()} on ${platformLabel(B.platform)}.`}{" "}
          Let&apos;s see how they line up.
        </p>
        <p className="rise rise-4 absolute bottom-0 left-0 text-sm font-semibold text-muted">Tap to continue</p>
      </div>
    ),
  });

  const sameTime = circDist(A.peakHour, B.peakHour) <= 2;
  slides.push({
    key: "schedule",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>When you play</Eyebrow>
        <Headline>{sameTime ? "Same time, same place" : "Different clocks"}</Headline>
        <p className="rise rise-2 mt-3 leading-7 text-muted">
          {n.a} {n.mine ? "peak" : "peaks"} around <strong className="font-semibold text-ink">{hourLabel(A.peakHour)}</strong>,{" "}
          {n.b} around <strong className="font-semibold text-ink">{hourLabel(B.peakHour)}</strong>.
        </p>
        <div className="rise rise-3 mt-auto">
          <Legend a={n.a} b={n.b} />
          <div className="mt-4"><HoursChart a={A.hours} b={B.hours} /></div>
          <div className="mt-6"><SyncBadge score={cat.schedule} /></div>
        </div>
      </div>
    ),
  });

  const fa = mainFormat(A), fb = mainFormat(B);
  slides.push({
    key: "tempo",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>Pace and time control</Eyebrow>
        <Headline>{fa === fb ? `${n.mine ? "You're" : "They're"} both ${fa} players` : `${cap(fa)} meets ${fb}`}</Headline>
        {A.stats.clockUse > 0 && B.stats.clockUse > 0 && (
          <p className="rise rise-2 mt-3 leading-7 text-muted">
            {n.a} {n.mine ? "use" : "uses"} <strong className="font-semibold text-ink">{Math.round(A.stats.clockUse * 100)}%</strong> of the clock in a typical game,{" "}
            {n.b} <strong className="font-semibold text-ink">{Math.round(B.stats.clockUse * 100)}%</strong>.
          </p>
        )}
        <div className="rise rise-3 mt-auto">
          <Legend a={n.a} b={n.b} />
          <div className="mt-4">
            <PairedBars rows={FORMATS.filter((f) => (A.formats[f] ?? 0) + (B.formats[f] ?? 0) > 0.02).map((f) => ({ label: cap(f), a: A.formats[f] ?? 0, b: B.formats[f] ?? 0 }))} />
          </div>
          <div className="mt-6"><SyncBadge score={cat.tempo} /></div>
        </div>
      </div>
    ),
  });

  const shared = r.sharedOpenings[0];
  slides.push({
    key: "openings",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>Openings</Eyebrow>
        <Headline>{shared ? <>{n.mine ? "You" : "They"} both play the {shared.name}</> : "Different repertoires"}</Headline>
        {shared && (
          <p className="rise rise-2 mt-3 leading-7 text-muted">
            As {shared.color === "white" ? "White" : "Black"}: {Math.round(shared.shareA * 100)}% of {n.mine ? "your" : `${A.username}'s`} games and {Math.round(shared.shareB * 100)}% of {B.username}&apos;s.
          </p>
        )}
        <div className="rise rise-3 mt-auto grid grid-cols-2 gap-3">
          {[{ p: A, who: n.a }, { p: B, who: n.b }].map(({ p, who }, k) => (
            <div key={k} className="min-w-0 rounded-[22px] border border-line bg-white/80 p-3.5">
              <p className="truncate text-xs font-bold uppercase tracking-[0.1em]" style={{ color: k ? "var(--accent)" : "var(--ink)" }}>{who}</p>
              {p.firstMove && <p className="display mt-2 text-2xl font-bold">1.{p.firstMove.move}</p>}
              <p className="mt-2 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted">White</p>
              <p className="line-clamp-2 text-sm font-semibold leading-5">{p.topWhite[0]?.name ?? "Varied"}</p>
              <p className="mt-2 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted">Black</p>
              <p className="line-clamp-2 text-sm font-semibold leading-5">{p.topBlack[0]?.name ?? "Varied"}</p>
            </div>
          ))}
        </div>
        <div className="rise rise-4 mt-6"><SyncBadge score={cat.openings} /></div>
      </div>
    ),
  });

  const samePiece = A.favouritePiece === B.favouritePiece;
  slides.push({
    key: "style",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>On the board</Eyebrow>
        <Headline>{samePiece ? `Both ${A.favouritePiece.toLowerCase()} people` : `${A.favouritePiece} vs ${B.favouritePiece.toLowerCase()}`}</Headline>
        <p className="rise rise-2 mt-3 leading-7 text-muted">The piece each of {n.mine ? "you" : "them"} moves most, after pawns and the king.</p>
        <div className="rise rise-3 mt-auto flex flex-col gap-3">
          {[
            { label: "Favourite piece", a: A.favouritePiece, b: B.favouritePiece },
            { label: "Moves per game", a: Math.round(A.stats.avgMoves), b: Math.round(B.stats.avgMoves) },
            { label: "Games per day", a: A.stats.gamesPerDay.toFixed(1), b: B.stats.gamesPerDay.toFixed(1) },
            { label: "Draws", a: `${Math.round(A.stats.drawRate * 100)}%`, b: `${Math.round(B.stats.drawRate * 100)}%` },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between rounded-[18px] border border-line bg-white/80 px-4 py-3">
              <span className="text-sm font-semibold text-muted">{row.label}</span>
              <span className="display text-lg font-bold">
                {row.a} <span className="text-muted/60">/</span> <span className="text-accent">{row.b}</span>
              </span>
            </div>
          ))}
          <div className="mt-3"><SyncBadge score={cat.style} /></div>
        </div>
      </div>
    ),
  });

  const ENDS: [string, string][] = [["mate", "Checkmate"], ["resign", "Resignation"], ["timeout", "On time"], ["abandon", "Abandoned"]];
  slides.push({
    key: "endings",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>How {n.mine ? "you" : "they"} win</Eyebrow>
        <Headline>
          {(() => {
            const top = (p: PlayerSummary) => Object.entries(p.winEnds).sort((x, y) => y[1] - x[1])[0]?.[0];
            const ta = top(A), tb = top(B);
            const label = (k?: string) => ENDS.find((e) => e[0] === k)?.[1].toLowerCase() ?? "resignation";
            return ta === tb ? `Both win mostly by ${label(ta)}` : `${cap(label(ta))} vs ${label(tb)}`;
          })()}
        </Headline>
        <div className="rise rise-3 mt-auto">
          <Legend a={n.a} b={n.b} />
          <div className="mt-4">
            <PairedBars rows={ENDS.filter(([k]) => (A.winEnds[k] ?? 0) + (B.winEnds[k] ?? 0) > 0.02).map(([k, l]) => ({ label: l, a: A.winEnds[k] ?? 0, b: B.winEnds[k] ?? 0 }))} />
          </div>
          <div className="mt-6"><SyncBadge score={cat.endings} /></div>
        </div>
      </div>
    ),
  });

  if (r.shared.length) {
    slides.push({
      key: "shared",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col">
          <Eyebrow>What {n.mine ? "you" : "they"} share</Eyebrow>
          <Headline>{r.shared.length > 2 ? "More alike than you'd think" : "A few things in common"}</Headline>
          <ul className="mt-auto flex flex-col gap-2.5">
            {r.shared.map((s, k) => (
              <li key={s.trait} className={`rise rise-${Math.min(5, k + 2)} rounded-[20px] border border-line bg-white/85 px-4 py-3.5 text-[1rem] font-medium leading-6`}>
                {text(s)}
              </li>
            ))}
          </ul>
        </div>
      ),
    });
  }

  if (r.opposites.length) {
    slides.push({
      key: "opposites",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col">
          <Eyebrow>Where {n.mine ? "you" : "they"} differ</Eyebrow>
          <Headline>Opposite habits</Headline>
          <ul className="mt-auto flex flex-col gap-2.5">
            {r.opposites.map((s, k) => (
              <li key={s.trait} className={`rise rise-${Math.min(5, k + 2)} rounded-[20px] border border-line bg-surface px-4 py-3.5 text-[1rem] font-medium leading-6`}>
                {text(s)}
              </li>
            ))}
          </ul>
        </div>
      ),
    });
  }

  slides.push({
    key: "score",
    tone: "dark",
    seconds: 6,
    content: (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Eyebrow dark>{n.pair}</Eyebrow>
        <p className="display rise rise-2 mt-4 text-[7.5rem] font-bold leading-none tabular-nums">{r.score}%</p>
        <p className="rise rise-3 mt-3 text-lg font-semibold text-white/80">chess compatible</p>
        <p className="rise rise-4 mt-6 max-w-[28ch] leading-7 text-white/60">
          A closer match than {Math.round(r.percentile * 100)}% of random pairs of players.
        </p>
      </div>
    ),
  });

  slides.push({
    key: "duo",
    tone: "dark",
    seconds: 6,
    content: (
      <div className="flex flex-1 flex-col justify-center">
        <Eyebrow dark>{n.mine ? "You two are" : "They are"}</Eyebrow>
        <h2 className="display rise rise-1 mt-3 text-[3.2rem] font-normal leading-[1.02] text-white">{r.personality.name}</h2>
        <p className="rise rise-3 mt-5 max-w-[30ch] text-[1.1rem] leading-7 text-white/70">{r.personality.tagline}</p>
      </div>
    ),
  });

  slides.push({
    key: "summary",
    content: (
      <div className="flex flex-1 flex-col">
        <div className="rise mt-2 rounded-[28px] border border-line bg-white/90 p-5 shadow-[0_24px_54px_rgba(96,18,42,0.10)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Avatar src={A.avatar} name={A.username} size={48} ring />
              <div className="-ml-3"><Avatar src={B.avatar} name={B.username} size={48} ring /></div>
            </div>
            <span className="display text-5xl font-bold tabular-nums text-accent-dark">{r.score}%</span>
          </div>
          <p className="mt-4 truncate text-sm font-semibold text-muted">{A.username} × {B.username}</p>
          <p className="display mt-1 text-[1.7rem] leading-tight">{r.personality.name}</p>
          <div className="mt-5"><CategoryBars cats={r.categories} /></div>
        </div>
        <div className="mt-auto pt-5">
          <ShareBar
            url={`/b/${r.id}`}
            imagePath={`/b/${r.id}/story.png`}
            fileName={`chessblend-${A.username}-${B.username}.png`}
            shareText={n.mine ? `${B.username} and I are ${r.score}% chess compatible: ${r.personality.name}.` : `${A.username} and ${B.username} are ${r.score}% chess compatible.`}
            secondary={
              n.mine
                ? [
                    { label: "Copy invite link", copyPath: `/?with=${A.platform}:${A.username}` },
                    { label: "Which master are you?", href: "/?mode=master" },
                    { label: "New blend", href: "/" },
                  ]
                : [
                    { label: `Blend with ${A.username}`, href: `/?with=${A.platform}:${A.username}` },
                    { label: "Make your own", href: "/" },
                  ]
            }
          />
        </div>
      </div>
    ),
  });

  return <Story slides={slides} preload={[A.avatar, B.avatar]} />;
}
