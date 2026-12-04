import type { TogetherStats } from "@/lib/together";
import type { Platform } from "@/lib/types";
import Board from "./Board";

const month = (ms: number) => new Date(ms).toLocaleString("en", { month: "long" });
const monthYear = (ms: number) => new Date(ms).toLocaleString("en", { month: "short", year: "numeric" });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

interface Fact { text: string; url?: string }

/** Friendly facts about the games two players have played against each other (besides the quickest win). */
function facts(t: TogetherStats, a: string, b: string, mine: boolean): Fact[] {
  const who = (w: "a" | "b") => (w === "a" ? a : b);
  const out: Fact[] = [];
  if (t.bestStreak) out.push({ text: `${who(t.bestStreak.who)} won ${t.bestStreak.games} in a row in ${month(t.bestStreak.month)}` });
  if (t.topOpening) out.push({ text: `${plural(t.topOpening.games, "game")} started with the ${t.topOpening.name}` });
  if (t.backToBack >= 2) out.push({ text: `${t.backToBack} times ${mine ? "you" : "they"} started the next game within 5 minutes` });
  if (t.flagged >= 2) out.push({ text: `${plural(t.flagged, "game")} came down to the clock` });
  return out;
}

const HOW: Record<string, string> = { mate: "by checkmate", resign: "by resignation", timeout: "on time", abandon: "by abandonment" };

/** `inline`: follows text on the same line, so it needs a gap before it. */
function ViewGame({ url, inline = true }: { url?: string; inline?: boolean }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${inline ? "ml-2" : ""} whitespace-nowrap text-sm font-semibold text-hl underline underline-offset-4`}>
      View game
    </a>
  );
}

function scopeLabel(t: TogetherStats): string {
  if (t.scope === "all") return `Every game since ${monthYear(t.first)}`;
  if (t.scope === "partial") return `Since ${monthYear(t.first)}`;
  return t.scope === "year" ? "In the past year" : "In recent games";
}

/** "You own this rivalry", "Dead even"... */
export function rivalryHeadline(t: TogetherStats, a: string, b: string, mine: boolean): string {
  if (t.games < 4) return t.games === 1 ? "One game together" : `${t.games} games together`;
  if (Math.abs(t.wins - t.losses) / t.games < 0.08) return "Dead even";
  const aLeads = t.wins > t.losses;
  if (aLeads) return mine ? "You own this rivalry" : `${a} owns this rivalry`;
  return `${b} owns this rivalry`;
}

function challengeUrl(platform: Platform, username: string) {
  return platform === "chesscom"
    ? `https://www.chess.com/play/online/new?opponent=${encodeURIComponent(username)}`
    : `https://lichess.org/?user=${encodeURIComponent(username)}#friend`;
}

function Pending({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold text-fg-muted" aria-live="polite">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent" />
      {text}
    </p>
  );
}

interface Props {
  t: TogetherStats | null;
  /** The full history is still downloading; the slide updates when it lands. */
  pending: boolean;
  a: string;
  b: string;
  mine: boolean;
  platform: Platform;
  bUsername: string;
}

export function TogetherSlide({ t, pending, a, b, mine, platform, bUsername }: Props) {
  if (!t) {
    return (
      <div className="flex flex-1 flex-col">
        <p className="eyebrow rise text-fg-muted">Head to head</p>
        <h2 className="display rise rise-1 mt-2.5 text-[2.5rem] font-normal leading-[1.04]">
          {pending ? "Digging up the history" : "Never played each other"}
        </h2>
        <div className="rise rise-2 my-auto">
          {pending ? (
            <Pending text={`Counting every game between ${mine ? "you" : a} and ${b}…`} />
          ) : (
            <>
              <p className="text-[1.05rem] leading-7 text-fg-muted">Not one game. Time to settle who&apos;s better.</p>
              <a href={challengeUrl(platform, bUsername)} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block rounded-[14px] bg-accent px-5 py-3 font-bold text-white shadow-[0_4px_0_#5d8a3a]">
                Challenge {b}
              </a>
            </>
          )}
        </div>
      </div>
    );
  }

  const pct = (x: number) => `${(x / t.games) * 100}%`;
  const who = (w: "a" | "b") => (w === "a" ? a : b);
  const fw = t.fastestWin;
  const lg = t.longestGame && t.games >= 2 && (!fw || t.longestGame.moves > fw.moves) ? t.longestGame : null;
  const list = facts(t, a, b, mine).slice(0, 4 - (fw ? 2 : 0) - (lg ? 1 : 0));
  // "blitz, drawn" or "blitz, You won on time". Results stored before this existed have no `who`.
  const lgResult = lg?.who === "draw" ? "drawn" : lg?.who ? `${who(lg.who)} won ${HOW[lg.end ?? ""] ?? ""}`.trim() : null;

  return (
    <div className="flex flex-1 flex-col">
      <p className="eyebrow rise text-fg-muted">Head to head</p>
      <h2 className="display rise rise-1 mt-2.5 text-[2.3rem] font-normal leading-[1.04]">{rivalryHeadline(t, a, b, mine)}</h2>

      <div className="rise rise-2 mt-4">
        <div className="flex items-end justify-between">
          <div><p className="display text-[2.6rem] font-bold leading-none tabular-nums">{t.wins}</p><p className="mt-1 text-sm font-semibold">{a}</p></div>
          {t.draws > 0 && <div className="pb-6 text-center text-sm text-fg-muted">{plural(t.draws, "draw")}</div>}
          <div className="text-right"><p className="display text-[2.6rem] font-bold leading-none tabular-nums">{t.losses}</p><p className="mt-1 text-sm font-semibold">{b}</p></div>
        </div>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-track">
          <div className="grow h-full bg-pa" style={{ width: pct(t.wins) }} />
          <div className="h-full bg-track" style={{ width: pct(t.draws) }} />
          <div className="grow h-full bg-pb" style={{ width: pct(t.losses), transformOrigin: "right" }} />
        </div>
        <div className="mt-2">
          {pending ? (
            <Pending text="Still counting older games…" />
          ) : (
            <p className="text-sm text-fg-muted">
              {scopeLabel(t)}, mostly {t.mainFormat}{t.variants ? `. Includes ${plural(t.variants, "variant game")}` : ""}.
            </p>
          )}
        </div>
      </div>

      <div className="my-auto flex flex-col gap-3 py-4">
        {fw && fw.sans.length > 0 && (
          <div className="rise rise-3 flex items-center gap-4">
            <div className="w-[40%] shrink-0"><Board moves={fw.sans} /></div>
            <div className="min-w-0">
              <p className="eyebrow text-fg-muted">Shortest game</p>
              <p className="display mt-1 text-[1.9rem] font-bold leading-none">{plural(fw.moves, "move")}</p>
              <p className="mt-1.5 text-[0.93rem] font-medium leading-5">{who(fw.who)} won {HOW[fw.end]}.</p>
              <ViewGame url={fw.url} inline={false} />
            </div>
          </div>
        )}
        {lg && (
          <div className="rise rise-4 flex items-center justify-between gap-3 rounded-[16px] border border-card-line bg-card px-4 py-3">
            <div className="min-w-0">
              <p className="eyebrow text-fg-muted">Longest game</p>
              <p className="mt-1 text-[0.93rem] font-medium leading-5">
                {cap(lg.timeClass)}{lgResult ? `, ${lgResult}` : ""}
              </p>
              <ViewGame url={lg.url} inline={false} />
            </div>
            <p className="display shrink-0 text-right text-[1.9rem] font-bold leading-none">{lg.moves}<span className="ml-1 text-sm font-semibold text-fg-muted">moves</span></p>
          </div>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {list.map((f, k) => (
          <li key={f.text} className={`rise rise-${Math.min(5, k + 3)} rounded-[16px] border border-card-line bg-card px-4 py-2.5 text-[0.93rem] font-medium leading-6`}>
            {f.text}
            <ViewGame url={f.url} />
          </li>
        ))}
      </ul>
    </div>
  );
}
