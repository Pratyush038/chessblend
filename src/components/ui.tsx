import type { Platform } from "@/lib/types";

export const platformLabel = (p: Platform) => (p === "chesscom" ? "Chess.com" : "Lichess");

export const profileUrl = (p: Platform, username: string) =>
  p === "chesscom" ? `https://www.chess.com/member/${username}` : `https://lichess.org/@/${username}`;

/** Avatar image, or an initial on a tinted square when the platform has none (Lichess). */
export function Avatar({ src, name, size = 56, ring = false }: { src?: string | null; name: string; size?: number; ring?: boolean }) {
  const style = { width: size, height: size, borderRadius: size * 0.22 };
  const ringCls = ring ? "ring-[3px] ring-[var(--bg)] shadow-[0_10px_26px_rgba(0,0,0,0.35)]" : "";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} style={style} className={`shrink-0 bg-card object-cover ${ringCls}`} />;
  }
  return (
    <div
      style={{ ...style, fontSize: size * 0.42 }}
      className={`display flex shrink-0 items-center justify-center border border-card-line bg-card font-bold text-hl ${ringCls}`}
      aria-hidden
    >
      {name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`display inline-flex items-center gap-2 text-[1.4rem] font-bold text-fg ${className}`}>
      <span aria-hidden className="grid h-[0.95em] w-[0.95em] grid-cols-2 overflow-hidden rounded-[3px]">
        <i className="bg-[var(--board-light)]" /><i className="bg-[var(--board-dark)]" />
        <i className="bg-[var(--board-dark)]" /><i className="bg-[var(--board-light)]" />
      </span>
      ChessBlend
    </span>
  );
}
