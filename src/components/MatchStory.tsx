"use client";

import { useEffect, useState } from "react";
import type { MatchRecord } from "@/lib/blend-service";
import Board from "./Board";
import CountUp from "./CountUp";
import PersonaSlide from "./Persona";
import ShareBar, { isMine } from "./ShareBar";
import Story, { Slide } from "./Story";
import { Avatar } from "./ui";

const titled = (m: { title: string | null; name: string }) => (m.title && /^W?[GIFCN]M$/.test(m.title) ? `${m.title} ${m.name}` : m.name);
const first = (name: string) => name.split(" ")[0];

export default function MatchStory({ record: r }: { record: MatchRecord }) {
  const [mine, setMine] = useState<boolean | null>(null);
  useEffect(() => setMine(isMine(r.id)), [r.id]);
  if (mine === null) return <main className="min-h-dvh" />;

  const me = r.player;
  const best = r.top[0];
  const master = r.best.master;
  const you = mine ? "You" : me.username;
  const text = (i: { text: string; third: string }) => (mine ? i.text : i.third);

  // The master's favourite opening as White, and whether the user plays it too.
  const sig = master.topWhite[0] ?? master.topBlack[0];
  const sigColor = master.topWhite[0] ? "white" : "black";
  const userPlaysIt = !!sig && [...me.topWhite, ...me.topBlack].some((o) => o.name === sig.name);

  const slides: Slide[] = [
    {
      key: "intro",
      tone: "dark",
      seconds: 5,
      content: (
        <div className="relative flex flex-1 flex-col justify-center">
          <div className="pop"><Avatar src={me.avatar} name={me.username} size={96} ring /></div>
          <p className="eyebrow rise mt-8 text-hl">Which master {mine ? "are you" : `is ${me.username}`}?</p>
          <h1 className="display rise rise-1 mt-3 text-[2.7rem] font-normal leading-[1.02]">
            {me.games.toLocaleString()} games against {r.mastersCompared} masters
          </h1>
          <p className="rise rise-2 mt-5 max-w-[30ch] leading-7 text-fg-muted">
            When {mine ? "you play" : "they play"}, how fast, which openings, the habits on the board and how games end.
          </p>
          <p className="rise rise-4 absolute bottom-0 left-0 text-sm font-semibold text-fg-muted">Tap to continue</p>
        </div>
      ),
    },
    ...(me.persona
      ? [{
          key: "persona",
          tone: "green" as const,
          seconds: 8,
          content: <PersonaSlide p={me.persona} intro={mine ? "First, you are" : `First, ${me.username} is`} color="w" />,
        }]
      : []),
    {
      key: "runners-up",
      tone: "cream",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col">
          <p className="eyebrow rise text-fg-muted">Close, but not quite</p>
          <h2 className="display rise rise-1 mt-2.5 text-[2.3rem] font-normal leading-[1.04]">The runners-up</h2>
          <ol className="mt-auto flex flex-col gap-2.5">
            {r.top.slice(1).reverse().map((m, k) => (
              <li key={m.username} className={`rise rise-${k + 2} flex items-center gap-3 rounded-[16px] border border-card-line bg-card p-3`}>
                <span className="display w-6 text-center text-lg font-bold text-fg-muted">{r.top.length - k}</span>
                <Avatar src={m.avatar} name={m.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{titled(m)}</p>
                  <p className="text-sm text-fg-muted">{m.match}% match</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      key: "reveal",
      tone: "green",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="eyebrow rise text-fg-muted">{you} {mine ? "play" : "plays"} like</p>
          <div className="pop rise-1 mt-6"><Avatar src={best.avatar} name={best.name} size={136} ring /></div>
          <h1 className="display rise rise-2 mt-6 text-[2.7rem] font-normal leading-[1.02]">{titled(best)}</h1>
          <p className="display rise rise-3 mt-4 text-[3.4rem] font-bold leading-none tabular-nums">
            <CountUp to={best.match} />%
          </p>
          <p className="rise rise-4 text-sm font-semibold text-fg-muted">match</p>
        </div>
      ),
    },
  ];

  slides.push({
    key: "why",
    tone: "dark",
    seconds: 8,
    content: (
      <div className="flex flex-1 flex-col">
        <p className="eyebrow rise text-fg-muted">What {mine ? "you" : "they"} share with {first(best.name)}</p>
        <h2 className="display rise rise-1 mt-2.5 text-[2.05rem] font-normal leading-[1.04]">
          {userPlaysIt && sig ? `${mine ? "You" : "They"} both play the ${sig.name}` : "Same instincts"}
        </h2>
        {sig?.line && (
          <div className="pop rise-2 mx-auto my-auto w-full max-w-[230px] py-4">
            <Board moves={sig.line} flip={sigColor === "black"} />
            <p className="mt-2 text-center text-xs font-semibold text-fg-muted">{first(best.name)}&apos;s favourite: {sig.name}</p>
          </div>
        )}
        <ul className={`flex flex-col gap-2 ${sig?.line ? "" : "mt-auto"}`}>
          {r.best.shared.slice(0, 3).map((s, k) => (
            <li key={s.trait} className={`rise rise-${k + 3} rounded-[16px] border border-card-line bg-card px-4 py-2.5`}>
              <p className="text-[0.95rem] font-medium leading-6">{text(s)}</p>
              {s.values && (
                <p className="mt-0.5 text-sm tabular-nums text-fg-muted">
                  {mine ? "You" : me.username} <strong className="text-fg">{s.values[0]}</strong> · {first(best.name)} <strong className="text-fg">{s.values[1]}</strong>
                </p>
              )}
            </li>
          ))}
          {!r.best.shared.length && r.best.opposites[0] && (
            <li className="rise rise-3 rounded-[16px] border border-dashed border-card-line px-4 py-2.5 text-[0.95rem] leading-6">{text(r.best.opposites[0])}</li>
          )}
        </ul>
      </div>
    ),
  });

  slides.push({
    key: "summary",
    tone: "dark",
    content: (
      <div className="flex flex-1 flex-col">
        <div className="rise rounded-[22px] border border-card-line bg-card p-5">
          <div className="flex items-center gap-4">
            <Avatar src={best.avatar} name={best.name} size={64} ring />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg-muted">{me.username} plays like</p>
              <p className="display text-[1.55rem] leading-tight">{titled(best)}</p>
              <p className="text-sm font-semibold text-hl">{best.match}% match</p>
            </div>
          </div>
          {me.persona && (
            <p className="mt-4 flex justify-between gap-3 border-t border-card-line pt-3 text-sm">
              <span className="font-semibold text-fg-muted">{mine ? "You are" : `${me.username} is`}</span>
              <span className="truncate font-semibold">{me.persona.name}</span>
            </p>
          )}
          <ol className="mt-4 flex flex-col gap-1 border-t border-card-line pt-3">
            {r.top.slice(1).map((m, k) => (
              <li key={m.username} className="flex justify-between text-sm">
                <span className="truncate"><span className="mr-2 font-semibold text-fg-muted">{k + 2}</span>{titled(m)}</span>
                <span className="tabular-nums text-fg-muted">{m.match}%</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-auto pt-5">
          <ShareBar
            url={`/m/${r.id}`}
            imagePath={`/m/${r.id}/story.png`}
            fileName={`chessblend-${me.username}-master.png`}
            shareText={mine ? `I play chess like ${titled(best)}. Which master are you?` : `${me.username} plays chess like ${titled(best)}.`}
            secondary={
              mine
                ? [
                    { label: "Blend with a friend", href: "/" },
                    { label: "Try another player", href: "/?mode=master" },
                  ]
                : [
                    { label: "Find your master", href: "/?mode=master" },
                    { label: `Blend with ${me.username}`, href: `/?with=${me.platform}:${me.username}` },
                  ]
            }
          />
        </div>
      </div>
    ),
  });

  return <Story slides={slides} preload={[me.avatar, ...r.top.map((m) => m.avatar)]} />;
}
