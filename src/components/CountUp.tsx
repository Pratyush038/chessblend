"use client";

import { useEffect, useState } from "react";

/** Counts from 0 up to `to` with an ease-out. Shows the final value right away with reduced motion. */
export default function CountUp({ to, ms = 1400 }: { to: number; ms?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setV(to);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setV(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // Background tabs pause animation frames; make sure the real number still lands.
    const done = setTimeout(() => setV(to), ms + 300);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
    };
  }, [to, ms]);
  return <>{v}</>;
}
