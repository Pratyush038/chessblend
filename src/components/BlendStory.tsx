"use client";

import { useEffect, useState } from "react";
import type { BlendRecord } from "@/lib/blend-service";
import type { Insight } from "@/lib/score";
import Board from "./Board";
import CountUp from "./CountUp";
import PersonaSlide from "./Persona";
import ShareBar, { isMine } from "./ShareBar";
import Story, { Slide } from "./Story";
import { TogetherSlide } from "./Together";
import { Avatar, platformLabel } from "./ui";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow rise text-fg-muted">{children}</p>;
}

function Headline({ children, size = "text-[2.3rem]" }: { children: React.ReactNode; size?: string }) {
  return <h2 className={`display rise rise-1 mt-2.5 font-normal leading-[1.04] ${size}`}>{children}</h2>;
}

/** A name with the player's chart color. */
function Who({ name, b }: { name: string; b?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-fg-muted">
      <i className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${b ? "bg-pb" : "bg-pa"}`} />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** "You" for the person who made the blend, usernames for everyone else. */
function useNames(r: BlendRecord) {
  const [mine, setMine] = useState<boolean | null>(null);
  useEffect(() => setMine(isMine(r.id)), [r.id]);
  const [a, b] = r.players;
  return {
    ready: mine !== null,
    mine: !!mine,
    a: mine ? "You" : a.username,
    b: b.username,
    we: mine ? "you" : "they",
    pair: mine ? `You and ${b.username}` : `${a.username} and ${b.username}`,
  };
}

/**
 * The head-to-head part of the record as it is now. A Chess.com pair's full history downloads in
 * the background while the story plays (see lib/rivalry.ts), so poll until it lands.
 */
function useLiveRivalry(r: BlendRecord) {
  const [live, setLive] = useState({ together: r.together, personality: r.personality, pending: !!r.rivalryPending });
  useEffect(() => {
    if (!r.rivalryPending) return;
    let stopped = false, tries = 0, timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stopped || tries++ > 80) return; // ~5 minutes, then the page just shows what it has
      try {
        const res = await fetch(`/api/blend/${r.id}/rivalry`, { cache: "no-store" });
        if (res.ok) {
          const d = await res.json();
          if (!d.pending) {
            if (!stopped) setLive({ together: d.together, personality: d.personality, pending: false });
            return;
          }
        }
      } catch {
        /* offline for a moment: try again */
      }
      timer = setTimeout(tick, 4000);
    };
    timer = setTimeout(tick, 3000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [r.id, r.rivalryPending]);
  return live;
}

/** One insight line with both players' numbers under it. */
function InsightCard({ i, text, a, b, dashed }: { i: Insight; text: string; a: string; b: string; dashed?: boolean }) {
  return (
    <div className={`rounded-[16px] border px-4 py-3 ${dashed ? "border-dashed border-card-line" : "border-card-line bg-card"}`}>
      <p className="text-[0.97rem] font-medium leading-6">{text}</p>
      {i.values && (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px] bg-pa" /><span className="text-fg-muted">{a}</span> <strong>{i.values[0]}</strong></span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px] bg-pb" /><span className="text-fg-muted">{b}</span> <strong>{i.values[1]}</strong></span>
        </div>
      )}
    </div>
  );
}

export default function BlendStory({ record: r }: { record: BlendRecord }) {
  const n = useNames(r);
  const live = useLiveRivalry(r);
  if (!n.ready) return <main className="min-h-dvh" />;
  const [A, B] = r.players;
  const text = (i: { text: string; third: string }) => (n.mine ? i.text : i.third);
  const slides: Slide[] = [];

  // 1. Intro
  slides.push({
    key: "intro",
    tone: "dark",
    seconds: 5,
    content: (
      <div className="relative flex flex-1 flex-col justify-center">
        <div className="pop flex items-center">
          <Avatar src={A.avatar} name={A.username} size={96} ring />
          <div className="-ml-4 mt-8"><Avatar src={B.avatar} name={B.username} size={96} ring /></div>
        </div>
        <p className="eyebrow rise mt-8 text-hl">A ChessBlend</p>
        <h1 className="display rise rise-1 mt-3 break-words text-[3.1rem] font-normal leading-none">
          {n.a} <span className="text-hl">×</span> {B.username}
        </h1>
        <p className="rise rise-2 mt-5 max-w-[30ch] text-[1.05rem] leading-7 text-fg-muted">
          {A.platform === B.platform
            ? `${(A.games + B.games).toLocaleString()} games from ${platformLabel(A.platform)}.`
            : `${A.games.toLocaleString()} games on ${platformLabel(A.platform)}, ${B.games.toLocaleString()} on ${platformLabel(B.platform)}.`}{" "}
          Who {n.mine ? "are you" : "are they"} at the board, and who wins when {n.we} meet?
        </p>
        <p className="rise rise-4 absolute bottom-0 left-0 text-sm font-semibold text-fg-muted">Tap to continue</p>
      </div>
    ),
  });

  // 2-3. Each player's chess personality (missing on results stored before personalities existed).
  if (A.persona) slides.push({ key: "persona-a", tone: "green", seconds: 8, content: <PersonaSlide p={A.persona} intro={n.mine ? "You are" : `${A.username} is`} color="w" /> });
  if (B.persona) slides.push({ key: "persona-b", tone: "cream", seconds: 8, content: <PersonaSlide p={B.persona} intro={`${B.username} is`} color="b" /> });

  // 4. Openings, with a board
  const shared = r.sharedOpenings[0];
  const boardLine = shared?.line ?? A.topWhite[0]?.line ?? B.topWhite[0]?.line;
  slides.push({
    key: "openings",
    tone: "dark",
    content: (
      <div className="flex flex-1 flex-col">
        <Eyebrow>Openings</Eyebrow>
        <Headline size="text-[2.05rem]">
          {shared ? `${cap(n.we)} both play the ${shared.name}` : A.firstMove && B.firstMove && A.firstMove.move !== B.firstMove.move ? `1.${A.firstMove.move} vs 1.${B.firstMove.move}` : "Different repertoires"}
        </Headline>
        {boardLine && (
          <div className="pop rise-2 mx-auto my-auto w-full max-w-[250px] py-4">
            <Board moves={boardLine} flip={shared?.color === "black"} />
            <p className="mt-2 text-center text-xs font-semibold text-fg-muted">
              {shared
                ? `As ${shared.color === "white" ? "White" : "Black"}: ${Math.round(shared.shareA * 100)}% of ${n.mine ? "your" : `${A.username}'s`} games, ${Math.round(shared.shareB * 100)}% of ${B.username}'s`
                : `${n.mine ? "Your" : `${A.username}'s`} usual ${A.topWhite[0]?.name ?? "opening"}`}
            </p>
          </div>
        )}
        <div className="rise rise-3 mt-auto grid grid-cols-2 gap-3">
          {[{ p: A, who: n.a }, { p: B, who: n.b, b: true }].map(({ p, who, b }) => (
            <div key={who} className="min-w-0 rounded-[16px] border border-card-line bg-card p-3">
              <Who name={who} b={b} />
              <p className="mt-2 line-clamp-2 text-[0.82rem] font-semibold leading-5"><span className="font-normal text-fg-muted">White </span>{p.topWhite[0]?.name ?? "Varied"}</p>
              <p className="mt-1 line-clamp-2 text-[0.82rem] font-semibold leading-5"><span className="font-normal text-fg-muted">Black </span>{p.topBlack[0]?.name ?? "Varied"}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  });

  // 5. Alike and different, with both players' numbers
  if (r.shared.length || r.opposites.length) {
    slides.push({
      key: "alike",
      tone: "green",
      seconds: 9,
      content: (
        <div className="flex flex-1 flex-col">
          <Eyebrow>Alike and different</Eyebrow>
          <Headline>{r.shared.length >= 3 ? "More alike than you'd think" : r.shared.length ? "Where it lines up" : "Opposites, mostly"}</Headline>
          <div className="my-auto flex flex-col gap-2 py-4">
            {r.shared.slice(0, 3).map((s, k) => (
              <div key={s.trait} className={`rise rise-${k + 2}`}><InsightCard i={s} text={text(s)} a={n.a} b={n.b} /></div>
            ))}
            {r.opposites.length > 0 && (
              <>
                <p className="eyebrow rise rise-4 mt-3 text-fg-muted">Not so much</p>
                {r.opposites.slice(0, r.shared.length ? 2 : 3).map((s) => (
                  <div key={s.trait} className="rise rise-5"><InsightCard i={s} text={text(s)} a={n.a} b={n.b} dashed /></div>
                ))}
              </>
            )}
          </div>
        </div>
      ),
    });
  }

  // 6. Head to head, the climax. Only possible on the same site; a Chess.com pair's full history
  // may still be downloading, and players who never met get a challenge link instead.
  if (A.platform === B.platform) {
    slides.push({
      key: "rivalry",
      tone: "cream",
      seconds: 9,
      content: <TogetherSlide t={live.together} pending={live.pending} a={n.a} b={n.b} mine={n.mine} platform={B.platform} bUsername={B.username} />,
    });
  }

  // 7. Score and duo name
  slides.push({
    key: "score",
    tone: "dark",
    seconds: 8,
    content: (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 50% 36%, rgba(129,182,76,0.32), transparent 340px)" }} />
        <p className="eyebrow rise relative text-fg-muted">{n.pair}</p>
        <p className="display pop rise-1 relative mt-3 text-[7.5rem] font-bold leading-none tabular-nums text-hl">
          <CountUp to={r.score} />%
        </p>
        <p className="rise rise-2 relative mt-1 text-lg font-semibold">chess compatible</p>
        <p className="rise rise-3 relative mt-1 text-sm text-fg-muted">Closer than {Math.round(r.percentile * 100)}% of random pairs</p>
        <div className="rise rise-4 relative mt-10">
          <p className="eyebrow text-fg-muted">{n.mine ? "You two are" : "They are"}</p>
          <p className="display mt-2 text-[2.4rem] leading-[1.05]">{live.personality.name}</p>
          <p className="mx-auto mt-3 max-w-[30ch] leading-6 text-fg-muted">{live.personality.tagline}</p>
        </div>
      </div>
    ),
  });

  // 8. Summary and sharing
  const t = live.together;
  slides.push({
    key: "summary",
    tone: "dark",
    content: (
      <div className="flex flex-1 flex-col">
        <div className="rise rounded-[22px] border border-card-line bg-card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Avatar src={A.avatar} name={A.username} size={48} ring />
              <div className="-ml-3"><Avatar src={B.avatar} name={B.username} size={48} ring /></div>
            </div>
            <span className="display text-5xl font-bold tabular-nums text-hl">{r.score}%</span>
          </div>
          <p className="mt-4 truncate text-sm font-semibold text-fg-muted">{A.username} × {B.username}</p>
          <p className="display mt-1 text-[1.7rem] leading-tight">{live.personality.name}</p>
          <dl className="mt-4 flex flex-col gap-2 border-t border-card-line pt-4 text-sm">
            {[{ p: A, who: A.username }, { p: B, who: B.username, b: true }].map(({ p, who, b }) =>
              p.persona ? (
                <div key={who} className="flex items-center justify-between gap-3">
                  <dt className="min-w-0"><Who name={who} b={b} /></dt>
                  <dd className="truncate font-semibold">{p.persona.name}</dd>
                </div>
              ) : null,
            )}
            {t && t.games >= 2 && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-bold uppercase tracking-[0.1em] text-fg-muted">Head to head</dt>
                <dd className="font-semibold tabular-nums">{t.wins}–{t.draws}–{t.losses}</dd>
              </div>
            )}
          </dl>
        </div>
        <div className="mt-auto pt-5">
          <ShareBar
            url={`/b/${r.id}`}
            imagePath={`/b/${r.id}/story.png`}
            fileName={`chessblend-${A.username}-${B.username}.png`}
            shareText={n.mine ? `${B.username} and I are ${r.score}% chess compatible: ${live.personality.name}.` : `${A.username} and ${B.username} are ${r.score}% chess compatible.`}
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
