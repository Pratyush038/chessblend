/** Small chart pieces for the story slides. Player A is ink, player B is raspberry. */

export const COLORS = { a: "var(--ink)", b: "var(--accent)" };
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Legend({ a, b, dark }: { a: string; b: string; dark?: boolean }) {
  return (
    <div className={`flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold ${dark ? "text-white/70" : "text-muted"}`}>
      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: dark ? "#fff" : COLORS.a }} />{a}</span>
      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS.b }} />{b}</span>
    </div>
  );
}

const HOUR_LABELS = ["12a", "4a", "8a", "12p", "4p", "8p"];

/** Six 4-hour buckets, two bars each. */
export function HoursChart({ a, b }: { a: number[]; b: number[] }) {
  const max = Math.max(...a, ...b, 0.01);
  return (
    <div>
      <div className="flex h-36 items-end gap-2">
        {HOUR_LABELS.map((_, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center gap-[3px]">
            {[a[i], b[i]].map((v, k) => (
              <div
                key={k}
                className="grow-y w-1/2 max-w-4 rounded-t-md"
                style={{ height: `${Math.max(2, (v / max) * 100)}%`, background: k ? COLORS.b : COLORS.a, animationDelay: `${0.2 + i * 0.06}s` }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-line pt-1.5">
        {HOUR_LABELS.map((l) => (
          <span key={l} className="flex-1 text-center text-[0.7rem] font-semibold text-muted">{l}</span>
        ))}
      </div>
    </div>
  );
}

/** Rows of paired horizontal bars, e.g. formats or how wins end. */
export function PairedBars({ rows }: { rows: { label: string; a: number; b: number }[] }) {
  return (
    <div className="flex flex-col gap-3.5">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-semibold text-ink">{r.label}</span>
            <span className="tabular-nums text-muted">{pct(r.a)} / {pct(r.b)}</span>
          </div>
          {[r.a, r.b].map((v, k) => (
            <div key={k} className="mb-1 h-2 overflow-hidden rounded-full bg-ink/[0.06]">
              <div className="grow h-full rounded-full" style={{ width: `${Math.max(1, v * 100)}%`, background: k ? COLORS.b : COLORS.a, animationDelay: `${0.2 + i * 0.08}s` }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** "84% in sync" badge for a category. */
export function SyncBadge({ score }: { score: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="display text-5xl font-bold tabular-nums text-accent-dark">{score}%</span>
      <span className="text-sm font-semibold text-muted">in sync</span>
    </div>
  );
}

/** Compact category list for summary cards. */
export function CategoryBars({ cats, dark }: { cats: { label: string; score: number }[]; dark?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {cats.map((c, i) => (
        <div key={c.label} className="flex items-center gap-3 text-[0.8rem]">
          <span className={`w-[44%] shrink-0 truncate font-semibold ${dark ? "text-white/80" : "text-ink"}`}>{c.label}</span>
          <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${dark ? "bg-white/15" : "bg-ink/[0.07]"}`}>
            <div className="grow h-full rounded-full bg-accent" style={{ width: `${c.score}%`, animationDelay: `${0.2 + i * 0.07}s` }} />
          </div>
          <span className={`w-9 text-right tabular-nums font-semibold ${dark ? "text-white/80" : "text-muted"}`}>{c.score}</span>
        </div>
      ))}
    </div>
  );
}
