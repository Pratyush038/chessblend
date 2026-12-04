import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { positionAfter } from "@/components/Board";
import type { BlendRecord, MatchRecord, PlayerSummary } from "./blend-service";

/** Renders link previews (1200x630) and story images (1080x1920) for stored results. */

const BG = "#22211e", CARD = "#2c2a27", FG = "#f3f1ec", MUTED = "#a9a59d", GREEN = "#81b64c", HL = "#9dd060";
const LIGHT = "#ebecd0", DARK = "#739552";
const glow = "radial-gradient(circle at 20% 10%, rgba(129,182,76,0.28), transparent 55%)";

let assets: Promise<{ fonts: { name: string; data: Buffer; weight: 400 | 600 | 700 }[]; pieces: Record<string, string> }> | null = null;
function loadAssets() {
  assets ??= (async () => {
    const fontDir = path.join(process.cwd(), "src", "assets", "fonts");
    const f = (file: string) => fs.readFile(path.join(fontDir, file));
    const pieces: Record<string, string> = {};
    for (const c of "wb") {
      for (const p of "KQRBNP") {
        const svg = await fs.readFile(path.join(process.cwd(), "public", "pieces", `${c}${p}.svg`));
        pieces[`${c}${p}`] = `data:image/svg+xml;base64,${svg.toString("base64")}`;
      }
    }
    return {
      fonts: [
        { name: "Space Grotesk", data: await f("space-grotesk-400.woff"), weight: 400 as const },
        { name: "Space Grotesk", data: await f("space-grotesk-700.woff"), weight: 700 as const },
        { name: "Plex", data: await f("ibm-plex-sans-400.woff"), weight: 400 as const },
        { name: "Plex", data: await f("ibm-plex-sans-600.woff"), weight: 600 as const },
      ],
      pieces,
    };
  })();
  return assets;
}

function Avatar({ src, name, size }: { src?: string | null; name: string; size: number }) {
  const common = { width: size, height: size, borderRadius: size * 0.22, border: `${Math.round(size / 20)}px solid ${BG}` };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} width={size} height={size} style={{ ...common, objectFit: "cover" }} alt="" />;
  }
  return (
    <div style={{ ...common, display: "flex", alignItems: "center", justifyContent: "center", background: CARD, color: HL, fontSize: size * 0.42, fontFamily: "Space Grotesk", fontWeight: 700 }}>
      {name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
    </div>
  );
}

/** Board diagram from flex rows (Satori has no CSS grid). */
function BoardImage({ moves, size, flip, pieces }: { moves: string[]; size: number; flip?: boolean; pieces: Record<string, string> }) {
  const { rows, lastMove } = positionAfter(moves);
  const ranks = flip ? [...rows].reverse().map((r) => [...r].reverse()) : rows;
  const sq = size / 8;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: size, height: size, borderRadius: 14, overflow: "hidden", boxShadow: "0 24px 50px rgba(0,0,0,0.4)" }}>
      {ranks.map((row, r) => (
        <div key={r} style={{ display: "flex" }}>
          {row.map((piece, f) => {
            const file = flip ? 7 - f : f;
            const rank = flip ? r + 1 : 8 - r;
            const square = `${"abcdefgh"[file]}${rank}`;
            const light = (file + rank) % 2 === 0; // file is 0-based, rank 1-based: a1 dark, h1 light
            const moved = lastMove && (lastMove.from === square || lastMove.to === square);
            return (
              <div key={f} style={{ display: "flex", width: sq, height: sq, background: moved ? (light ? "#f5f682" : "#b9ca43") : light ? LIGHT : DARK }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {piece && <img src={pieces[piece]} width={sq} height={sq} alt="" />}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Logo({ size }: { size: number }) {
  const q = size * 0.45;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, fontFamily: "Space Grotesk", fontWeight: 700, fontSize: size, color: FG }}>
      <div style={{ display: "flex", flexWrap: "wrap", width: q * 2, height: q * 2, borderRadius: 6, overflow: "hidden" }}>
        <div style={{ width: q, height: q, background: LIGHT }} /><div style={{ width: q, height: q, background: DARK }} />
        <div style={{ width: q, height: q, background: DARK }} /><div style={{ width: q, height: q, background: LIGHT }} />
      </div>
      ChessBlend
    </div>
  );
}

function Footer({ scale, tagline }: { scale: number; tagline: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "Plex", fontSize: 26 * scale, color: MUTED }}>
      <Logo size={38 * scale} />
      <div style={{ display: "flex" }}>{tagline}</div>
    </div>
  );
}

const frame = (story: boolean) => ({
  display: "flex", flexDirection: "column" as const, width: "100%", height: "100%", background: BG, backgroundImage: glow,
  padding: story ? 100 : 60, color: FG, justifyContent: "space-between" as const,
});

/** "prats_3 is The Night Owl", with their piece. */
function PersonaRow({ p, color, pieces, s }: { p: PlayerSummary; color: "w" | "b"; pieces: Record<string, string>; s: number }) {
  if (!p.persona) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24 * s }}>
      <div style={{ display: "flex", width: 88 * s, height: 88 * s, borderRadius: 88 * s, alignItems: "center", justifyContent: "center", background: color === "b" ? LIGHT : "rgba(0,0,0,0.25)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pieces[`${color}${p.persona.piece}`]} width={66 * s} height={66 * s} alt="" />
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 24 * s, color: MUTED }}>{`${p.username} is`}</div>
        <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 40 * s, lineHeight: 1.1 }}>{p.persona.name}</div>
      </div>
    </div>
  );
}

function blendCard(r: BlendRecord, story: boolean, pieces: Record<string, string>) {
  const [A, B] = r.players;
  const s = story ? 1.5 : 1;
  const t = r.together && r.together.games >= 2 ? r.together : null;
  const shared = r.sharedOpenings[0];
  const line = shared?.line ?? A.topWhite[0]?.line;
  const caption = shared ? `Both play the ${shared.name}` : A.topWhite[0] ? `${A.username}'s ${A.topWhite[0].name}` : "";
  const leader = t && Math.abs(t.wins - t.losses) / t.games >= 0.08 ? (t.wins > t.losses ? A.username : B.username) : null;
  const header = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Avatar src={A.avatar} name={A.username} size={110 * s} />
        <div style={{ display: "flex", marginLeft: -22 * s }}><Avatar src={B.avatar} name={B.username} size={110 * s} /></div>
        <div style={{ display: "flex", marginLeft: "auto", alignItems: "flex-end", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 140 * s, lineHeight: 1, color: HL }}>
          {r.score}<span style={{ fontSize: 76 * s }}>%</span>
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 32 * s, fontFamily: "Plex", fontWeight: 600, fontSize: 30 * s, color: MUTED }}>
        {A.username} × {B.username}
      </div>
      <div style={{ display: "flex", marginTop: 6 * s, fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 60 * s, lineHeight: 1.05, letterSpacing: -1 }}>
        {r.personality.name}
      </div>
      {t && !story && (
        <div style={{ display: "flex", marginTop: 14, fontFamily: "Plex", fontWeight: 600, fontSize: 28, color: HL }}>
          {`Head to head ${t.wins}–${t.draws}–${t.losses}`}
        </div>
      )}
    </div>
  );

  if (!story) {
    return (
      <div style={{ ...frame(false), flexDirection: "row", alignItems: "stretch" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 48 }}>
          {header}
          <Footer scale={1} tagline="" />
        </div>
        {line && (
          <div style={{ display: "flex", alignItems: "center" }}>
            <BoardImage moves={line} size={420} flip={shared?.color === "black"} pieces={pieces} />
          </div>
        )}
      </div>
    );
  }

  // Story: the two personalities, then the rivalry if they have one (the board otherwise).
  return (
    <div style={frame(true)}>
      {header}
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <PersonaRow p={A} color="w" pieces={pieces} s={1.3} />
        <PersonaRow p={B} color="b" pieces={pieces} s={1.3} />
      </div>
      {t ? (
        <div style={{ display: "flex", flexDirection: "column", padding: 48, borderRadius: 40, background: CARD }}>
          <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 28, letterSpacing: 4, color: MUTED }}>HEAD TO HEAD</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 24 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 120, lineHeight: 1, color: LIGHT }}>{String(t.wins)}</div>
              <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 30, marginTop: 8 }}>{A.username}</div>
            </div>
            {t.draws > 0 && <div style={{ display: "flex", fontFamily: "Plex", fontSize: 30, color: MUTED, paddingBottom: 52 }}>{`${t.draws} drawn`}</div>}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 120, lineHeight: 1, color: GREEN }}>{String(t.losses)}</div>
              <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 30, marginTop: 8 }}>{B.username}</div>
            </div>
          </div>
          <div style={{ display: "flex", height: 18, marginTop: 28, borderRadius: 18, overflow: "hidden", background: "rgba(255,255,255,0.1)" }}>
            <div style={{ display: "flex", width: `${(t.wins / t.games) * 100}%`, background: LIGHT }} />
            <div style={{ display: "flex", width: `${(t.draws / t.games) * 100}%` }} />
            <div style={{ display: "flex", width: `${(t.losses / t.games) * 100}%`, background: GREEN }} />
          </div>
          <div style={{ display: "flex", marginTop: 24, fontFamily: "Plex", fontWeight: 600, fontSize: 32, color: HL }}>
            {leader ? `${leader} owns this rivalry` : t.games >= 4 ? "Dead even" : `${t.games} games together`}
          </div>
        </div>
      ) : line ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <BoardImage moves={line} size={520} flip={shared?.color === "black"} pieces={pieces} />
          <div style={{ display: "flex", marginTop: 22, fontFamily: "Plex", fontWeight: 600, fontSize: 30, color: MUTED }}>{caption}</div>
        </div>
      ) : null}
      <Footer scale={1.4} tagline="Blend your chess with a friend" />
    </div>
  );
}

function matchCard(r: MatchRecord, story: boolean, pieces: Record<string, string>) {
  const P = r.player, [best, ...rest] = r.top;
  const s = story ? 1.5 : 1;
  const sig = r.best.master.topWhite[0];
  const header = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 26 * s, letterSpacing: 4, color: MUTED }}>
        {`${P.username} PLAYS LIKE`.toUpperCase()}
      </div>
      <div style={{ display: "flex", alignItems: "center", marginTop: 32 * s, gap: 32 * s }}>
        <Avatar src={best.avatar} name={best.name} size={140 * s} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          {/* Shrinks and wraps so long names don't run under the board in the OG card. */}
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: story ? 99 : 54, lineHeight: 1.02, letterSpacing: -1 }}>{best.name}</div>
          {best.title && <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 28 * s, color: HL, marginTop: 8 }}>{best.title}</div>}
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 32 * s, fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 56 * s, color: HL }}>
        {`${best.match}% match`}
      </div>
      {story && P.persona && (
        <div style={{ display: "flex", marginTop: 20, fontFamily: "Plex", fontWeight: 600, fontSize: 34, color: MUTED }}>
          {`${P.username} is ${P.persona.name}`}
        </div>
      )}
    </div>
  );

  if (!story) {
    return (
      <div style={{ ...frame(false), flexDirection: "row", alignItems: "stretch" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 48 }}>
          {header}
          <Footer scale={1} tagline="" />
        </div>
        {sig?.line && (
          <div style={{ display: "flex", alignItems: "center" }}>
            <BoardImage moves={sig.line} size={420} pieces={pieces} />
          </div>
        )}
      </div>
    );
  }
  return (
    <div style={frame(true)}>
      {header}
      {sig?.line && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <BoardImage moves={sig.line} size={520} pieces={pieces} />
          <div style={{ display: "flex", marginTop: 22, fontFamily: "Plex", fontWeight: 600, fontSize: 30, color: MUTED }}>{`${best.name.split(" ")[0]}'s favourite: ${sig.name}`}</div>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 20, fontFamily: "Plex", fontSize: 38, color: FG }}>
        {rest.map((m, k) => (
          <div key={m.username} style={{ display: "flex", justifyContent: "space-between" }}>
            <span>{`${k + 2}. ${m.name}`}</span><span style={{ color: MUTED }}>{`${m.match}%`}</span>
          </div>
        ))}
      </div>
      <Footer scale={1.4} tagline="Which master are you?" />
    </div>
  );
}

export async function renderShareImage(r: BlendRecord | MatchRecord, format: "og" | "story") {
  const size = format === "og" ? { width: 1200, height: 630 } : { width: 1080, height: 1920 };
  const { fonts, pieces } = await loadAssets();
  const node = r.kind === "blend" ? blendCard(r, format === "story", pieces) : matchCard(r, format === "story", pieces);
  // While a pair's full head-to-head history is still downloading, the image will change soon.
  const cacheControl = r.kind === "blend" && r.rivalryPending ? "no-store" : "public, max-age=86400, immutable";
  return new ImageResponse(node, { ...size, fonts, headers: { "Cache-Control": cacheControl } });
}

export function notFoundImage(format: "og" | "story") {
  const size = format === "og" ? { width: 1200, height: 630 } : { width: 1080, height: 1920 };
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: BG, color: MUTED, fontSize: 48 }}>ChessBlend</div>,
    size,
  );
}
