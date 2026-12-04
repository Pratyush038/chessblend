/** Small chart pieces for the story slides. Colors come from the slide tone (see globals.css). */

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Legend({ a, b }: { a: string; b: string }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-fg-muted">
      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-pa" />{a}</span>
      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-pb" />{b}</span>
    </div>
  );
}

const HOUR_LABELS = ["12a", "4a", "8a", "12p", "4p", "8p"];

/** Six 4-hour buckets, two bars each. */
export function HoursChart({ a, b, height = 112 }: { a: number[]; b: number[]; height?: number }) {
  const max = Math.max(...a, ...b, 0.01);
  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }}>
        {HOUR_LABELS.map((_, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center gap-[3px]">
            {[a[i], b[i]].map((v, k) => (
              <div
                key={k}
                className={`grow-y w-1/2 max-w-4 rounded-t-[4px] ${k ? "bg-pb" : "bg-pa"}`}
                style={{ height: `${Math.max(3, (v / max) * 100)}%`, animationDelay: `${0.2 + i * 0.06}s` }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-card-line pt-1.5">
        {HOUR_LABELS.map((l) => (
          <span key={l} className="flex-1 text-center text-[0.7rem] font-semibold text-fg-muted">{l}</span>
        ))}
      </div>
    </div>
  );
}

/** Rows of paired horizontal bars, e.g. time controls. */
export function PairedBars({ rows }: { rows: { label: string; a: number; b: number }[] }) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-semibold">{r.label}</span>
            <span className="tabular-nums text-fg-muted">{pct(r.a)} / {pct(r.b)}</span>
          </div>
          {[r.a, r.b].map((v, k) => (
            <div key={k} className="mb-1 h-2 overflow-hidden rounded-full bg-track">
              <div className={`grow h-full rounded-full ${k ? "bg-pb" : "bg-pa"}`} style={{ width: `${Math.max(1, v * 100)}%`, animationDelay: `${0.2 + i * 0.08}s` }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Compact category list for summary cards. */
export function CategoryBars({ cats }: { cats: { label: string; score: number }[] }) {
  return (
    <div className="flex flex-col gap-2">
      {cats.map((c, i) => (
        <div key={c.label} className="flex items-center gap-3 text-[0.8rem]">
          <span className="w-[44%] shrink-0 truncate font-semibold">{c.label}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
            <div className="grow h-full rounded-full bg-accent" style={{ width: `${c.score}%`, animationDelay: `${0.2 + i * 0.07}s` }} />
          </div>
          <span className="w-8 text-right font-semibold tabular-nums text-fg-muted">{c.score}</span>
        </div>
      ))}
    </div>
  );
}

const PIECE_CODE: Record<string, string> = { Pawn: "P", Knight: "N", Bishop: "B", Rook: "R", Queen: "Q", King: "K" };

/** A large piece drawing. `piece` is a name ("Knight") or a letter ("N"). */
export function PieceIcon({ piece, color, size = 120 }: { piece: string; color: "w" | "b"; size?: number }) {
  const code = PIECE_CODE[piece] ?? ("KQRBNP".includes(piece) && piece.length === 1 ? piece : "N");
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/pieces/${color}${code}.svg`} alt="" width={size} height={size} className="drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]" />;
}
