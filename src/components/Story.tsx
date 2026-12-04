"use client";

import Link from "next/link";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./ui";

export type Tone = "dark" | "green" | "cream";

export interface Slide {
  key: string;
  tone?: Tone;
  /** Seconds before auto-advancing. The last slide never auto-advances. */
  seconds?: number;
  content: ReactNode;
}

/**
 * Full-screen story player: progress bars, tap right/left to move, hold to pause,
 * arrow keys on desktop. Phone-sized frame on larger screens.
 */
export default function Story({ slides, preload = [] }: { slides: Slide[]; preload?: (string | null | undefined)[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const holdStart = useRef(0);
  const last = slides.length - 1;
  const slide = slides[i];
  const tone = slide.tone ?? "dark";
  const seconds = slide.seconds ?? 6;

  // Fetch images up front so slides don't show empty avatars or boards while they load.
  const preloadKey = [...preload.filter(Boolean), ..."KQRBNP".split("").flatMap((p) => [`/pieces/w${p}.svg`, `/pieces/b${p}.svg`])].join("|");
  useEffect(() => {
    for (const src of preloadKey.split("|")) if (src) new Image().src = src;
  }, [preloadKey]);

  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(last, x + d))), [last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") go(-1);
    };
    const onVis = () => setPaused(document.hidden);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [go]);

  // Tap zones: left third goes back, the rest goes forward. A long press only pauses.
  const onControl = (e: React.PointerEvent) => (e.target as HTMLElement).closest("a,button") !== null;
  const onDown = (e: React.PointerEvent) => {
    if (onControl(e)) return;
    holdStart.current = Date.now();
    setPaused(true);
  };
  const onUp = (e: React.PointerEvent) => {
    setPaused(false);
    if (onControl(e) || Date.now() - holdStart.current > 300) return;
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width / 3 ? -1 : 1);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center sm:p-4">
      <div
        className={`tone-${tone} relative flex h-dvh w-full flex-col overflow-hidden bg-bg text-fg transition-colors duration-500 sm:h-[min(880px,calc(100dvh-32px))] sm:max-w-[440px] sm:rounded-[28px] sm:border sm:border-card-line sm:shadow-[0_30px_70px_rgba(0,0,0,0.45)]`}
      >
        <div aria-hidden className="checker pointer-events-none absolute inset-0" />

        <div className="relative z-20 flex gap-1 px-3 pt-3">
          {slides.map((s, k) => (
            <div key={s.key} className="h-[3px] flex-1 overflow-hidden rounded-full bg-track">
              <div
                key={k === i ? `on-${i}` : "off"}
                className="h-full origin-left rounded-full bg-fg"
                style={
                  k < i || (k === i && k === last)
                    ? { transform: "scaleX(1)" }
                    : k === i
                      ? { animation: `story-progress ${seconds}s linear forwards`, animationPlayState: paused ? "paused" : "running" }
                      : { transform: "scaleX(0)" }
                }
                onAnimationEnd={() => k === i && go(1)}
              />
            </div>
          ))}
        </div>

        <div className="relative z-20 flex items-center justify-between px-4 pt-3">
          <Link href="/"><Logo className="text-[1.1rem]" /></Link>
          <span className="text-xs font-semibold tabular-nums text-fg-muted">{i + 1} / {slides.length}</span>
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 select-none flex-col" onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={() => setPaused(false)}>
          <div key={slide.key} className="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-5">
            {slide.content}
          </div>
        </div>
      </div>
    </main>
  );
}
