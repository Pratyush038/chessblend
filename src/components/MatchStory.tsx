"use client";

import { useEffect, useState } from "react";
import type { MatchRecord } from "@/lib/blend-service";
import { CategoryBars } from "./charts";
import ShareBar, { isMine } from "./ShareBar";
import Story, { Slide } from "./Story";
import { Avatar } from "./ui";

const titled = (m: { title: string | null; name: string }) => (m.title && /^W?[GIFCN]M$/.test(m.title) ? `${m.title} ${m.name}` : m.name);

export default function MatchStory({ record: r }: { record: MatchRecord }) {
  const [mine, setMine] = useState<boolean | null>(null);
  useEffect(() => setMine(isMine(r.id)), [r.id]);
  if (mine === null) return <main className="min-h-dvh" />;

  const me = r.player;
  const best = r.top[0];
  const you = mine ? "You" : me.username;
  const your = mine ? "your" : `${me.username}'s`;
  const text = (i: { text: string; third: string }) => (mine ? i.text : i.third);

  const slides: Slide[] = [
    {
      key: "intro",
      seconds: 5,
      content: (
        <div className="relative flex flex-1 flex-col justify-center">
          <Avatar src={me.avatar} name={me.username} size={96} ring />
          <p className="eyebrow rise mt-8 text-ink">Which master {mine ? "are you" : `is ${me.username}`}?</p>
          <h1 className="display rise rise-1 mt-3 text-[2.7rem] font-normal leading-[1.02]">
            {me.games.toLocaleString()} games against {r.mastersCompared} masters
          </h1>
          <p className="rise rise-2 mt-5 max-w-[30ch] leading-7 text-muted">
            When {mine ? "you play" : "they play"}, how fast, which openings, the habits on the board and how games end.
          </p>
          <p className="rise rise-4 absolute bottom-0 left-0 text-sm font-semibold text-muted">Tap to continue</p>
        </div>
      ),
    },
    {
      key: "runners-up",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col">
          <p className="eyebrow rise text-ink">Close, but not quite</p>
          <h2 className="display rise rise-1 mt-3 text-[2.15rem] font-normal leading-[1.05]">The runners-up</h2>
          <ol className="mt-auto flex flex-col gap-2.5">
            {r.top.slice(1).reverse().map((m, k) => (
              <li key={m.username} className={`rise rise-${k + 2} flex items-center gap-3 rounded-[20px] border border-line bg-white/85 p-3`}>
                <span className="display w-7 text-center text-lg font-bold text-muted">{r.top.length - k}</span>
                <Avatar src={m.avatar} name={m.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{titled(m)}</p>
                  <p className="text-sm text-muted">{m.match}% match</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      key: "reveal",
      tone: "dark",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="eyebrow rise text-white/70">{you} {mine ? "play" : "plays"} like</p>
          <div className="rise rise-1 mt-6"><Avatar src={best.avatar} name={best.name} size={132} ring /></div>
          <h1 className="display rise rise-2 mt-6 text-[2.8rem] font-normal leading-[1.02] text-white">{titled(best)}</h1>
          <p className="rise rise-3 mt-5 max-w-[28ch] leading-7 text-white/70">
            A <strong className="text-white">{best.match}%</strong> match, out of {r.mastersCompared} grandmasters and chess creators.
          </p>
        </div>
      ),
    },
  ];

  if (r.best.shared.length) {
    slides.push({
      key: "shared",
      seconds: 7,
      content: (
        <div className="flex flex-1 flex-col">
          <p className="eyebrow rise text-ink">What {mine ? "you" : "they"} share with {best.name.split(" ")[0]}</p>
          <h2 className="display rise rise-1 mt-3 text-[2.15rem] font-normal leading-[1.05]">Same instincts</h2>
          <ul className="mt-auto flex flex-col gap-2.5">
            {r.best.shared.map((s, k) => (
              <li key={s.trait} className={`rise rise-${Math.min(5, k + 2)} rounded-[20px] border border-line bg-white/85 px-4 py-3.5 font-medium leading-6`}>{text(s)}</li>
            ))}
          </ul>
        </div>
      ),
    });
  }

  slides.push({
    key: "categories",
    seconds: 7,
    content: (
      <div className="flex flex-1 flex-col">
        <p className="eyebrow rise text-ink">{your} habits vs {best.name.split(" ")[0]}</p>
        <h2 className="display rise rise-1 mt-3 text-[2.15rem] font-normal leading-[1.05]">Where it lines up</h2>
        {r.best.opposites[0] && (
          <p className="rise rise-2 mt-3 leading-7 text-muted">The biggest difference: {text(r.best.opposites[0]).replace(/^./, (c) => c.toLowerCase())}.</p>
        )}
        <div className="rise rise-3 mt-auto rounded-[24px] border border-line bg-white/85 p-5">
          <CategoryBars cats={r.best.categories} />
        </div>
      </div>
    ),
  });

  slides.push({
    key: "summary",
    content: (
      <div className="flex flex-1 flex-col">
        <div className="rise mt-2 rounded-[28px] border border-line bg-white/90 p-5 shadow-[0_24px_54px_rgba(96,18,42,0.10)]">
          <div className="flex items-center gap-4">
            <Avatar src={best.avatar} name={best.name} size={64} ring />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-muted">{me.username} plays like</p>
              <p className="display text-[1.6rem] leading-tight">{titled(best)}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted"><strong className="text-accent-dark">{best.match}%</strong> match</p>
          <ol className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4">
            {r.top.slice(1).map((m, k) => (
              <li key={m.username} className="flex justify-between text-sm">
                <span className="truncate"><span className="mr-2 font-semibold text-muted">{k + 2}</span>{titled(m)}</span>
                <span className="tabular-nums text-muted">{m.match}%</span>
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
