import type { Platform } from "@/lib/types";

export const platformLabel = (p: Platform) => (p === "chesscom" ? "Chess.com" : "Lichess");

export const profileUrl = (p: Platform, username: string) =>
  p === "chesscom" ? `https://www.chess.com/member/${username}` : `https://lichess.org/@/${username}`;

/** Avatar image, or initials on a tinted circle when the platform has none (Lichess). */
export function Avatar({ src, name, size = 56, ring = false }: { src?: string | null; name: string; size?: number; ring?: boolean }) {
  const style = { width: size, height: size };
  const ringCls = ring ? "ring-4 ring-white shadow-[0_12px_30px_rgba(96,18,42,0.18)]" : "";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} style={style} className={`shrink-0 rounded-full bg-surface object-cover ${ringCls}`} />;
  }
  return (
    <div
      style={{ ...style, fontSize: size * 0.4 }}
      className={`display flex shrink-0 items-center justify-center rounded-full border border-line bg-surface font-bold text-accent-dark ${ringCls}`}
      aria-hidden
    >
      {name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return <span className={`display text-[1.45rem] font-bold text-ink ${className}`}>ChessBlend</span>;
}
