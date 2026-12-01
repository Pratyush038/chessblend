import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { BlendRecord, MatchRecord } from "./blend-service";

/** Renders link previews (1200x630) and story images (1080x1920) for stored results. */

const INK = "#221417", ACCENT = "#c72454", PAGE = "#fff8f7", MUTED = "#6e5259";

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 700 }[]> | null = null;
function loadFonts() {
  fonts ??= (async () => {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    const f = (file: string) => fs.readFile(path.join(dir, file));
    return [
      { name: "Space Grotesk", data: await f("space-grotesk-400.woff"), weight: 400 as const },
      { name: "Space Grotesk", data: await f("space-grotesk-700.woff"), weight: 700 as const },
      { name: "Plex", data: await f("ibm-plex-sans-400.woff"), weight: 400 as const },
      { name: "Plex", data: await f("ibm-plex-sans-600.woff"), weight: 600 as const },
    ];
  })();
  return fonts;
}

function Avatar({ src, name, size }: { src?: string | null; name: string; size: number }) {
  const common = { width: size, height: size, borderRadius: size, border: `${Math.round(size / 18)}px solid ${PAGE}` };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} width={size} height={size} style={{ ...common, objectFit: "cover" }} alt="" />;
  }
  return (
    <div style={{ ...common, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff0f0", color: "#8b1739", fontSize: size * 0.42, fontFamily: "Space Grotesk", fontWeight: 700 }}>
      {name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
    </div>
  );
}

function Bars({ cats, scale }: { cats: { label: string; score: number }[]; scale: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 * scale }}>
      {cats.map((c) => (
        <div key={c.label} style={{ display: "flex", alignItems: "center", gap: 20 * scale, fontSize: 26 * scale, color: "rgba(255,255,255,0.85)", fontFamily: "Plex", fontWeight: 600 }}>
          <div style={{ display: "flex", width: 330 * scale }}>{c.label}</div>
          <div style={{ display: "flex", flex: 1, height: 12 * scale, borderRadius: 12, background: "rgba(255,255,255,0.15)" }}>
            <div style={{ display: "flex", width: `${c.score}%`, height: "100%", borderRadius: 12, background: ACCENT }} />
          </div>
          <div style={{ display: "flex", width: 56 * scale, justifyContent: "flex-end" }}>{c.score}</div>
        </div>
      ))}
    </div>
  );
}

const glow = `radial-gradient(circle at 30% 20%, rgba(199,36,84,0.45), transparent 60%)`;

function Footer({ scale }: { scale: number }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "Plex", fontSize: 26 * scale, color: "rgba(255,255,255,0.6)" }}>
      <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 40 * scale, color: "#fff" }}>ChessBlend</div>
      <div style={{ display: "flex" }}>Blend your chess with a friend</div>
    </div>
  );
}

function blendCard(r: BlendRecord, story: boolean) {
  const [A, B] = r.players;
  const s = story ? 1.6 : 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: INK, backgroundImage: glow, padding: story ? 110 : 64, color: "#fff", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <Avatar src={A.avatar} name={A.username} size={120 * s} />
          <div style={{ display: "flex", marginLeft: -28 * s }}><Avatar src={B.avatar} name={B.username} size={120 * s} /></div>
          <div style={{ display: "flex", marginLeft: "auto", alignItems: "flex-end", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 150 * s, lineHeight: 1 }}>
            {r.score}<span style={{ color: ACCENT, fontSize: 80 * s }}>%</span>
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 36 * s, fontFamily: "Plex", fontWeight: 600, fontSize: 32 * s, color: "rgba(255,255,255,0.7)" }}>
          {A.username} × {B.username}
        </div>
        <div style={{ display: "flex", marginTop: 6 * s, fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 64 * s, lineHeight: 1.05, letterSpacing: -1 }}>
          {r.personality.name}
        </div>
      </div>
      {story && <Bars cats={r.categories} scale={1.5} />}
      {story && r.shared[0] && (
        <div style={{ display: "flex", fontFamily: "Plex", fontSize: 40, lineHeight: 1.4, color: "rgba(255,255,255,0.85)", borderLeft: `6px solid ${ACCENT}`, paddingLeft: 32 }}>
          {r.shared[0].third}
        </div>
      )}
      <Footer scale={story ? 1.4 : 1} />
    </div>
  );
}

function matchCard(r: MatchRecord, story: boolean) {
  const P = r.player, [best, ...rest] = r.top;
  const s = story ? 1.6 : 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: INK, backgroundImage: glow, padding: story ? 110 : 64, color: "#fff", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 26 * s, letterSpacing: 4, color: "rgba(255,255,255,0.65)" }}>
          {`${P.username} PLAYS LIKE`.toUpperCase()}
        </div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 36 * s, gap: 36 * s }}>
          <Avatar src={best.avatar} name={best.name} size={150 * s} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 72 * s, lineHeight: 1.02, letterSpacing: -1 }}>{best.name}</div>
            {best.title && <div style={{ display: "flex", fontFamily: "Plex", fontWeight: 600, fontSize: 30 * s, color: ACCENT, marginTop: 8 }}>{best.title}</div>}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 36 * s, fontFamily: "Plex", fontSize: 32 * s, color: "rgba(255,255,255,0.75)" }}>
          {`${best.match}% match`}
        </div>
      </div>
      {story && (
        <div style={{ display: "flex", flexDirection: "column", gap: 22, fontFamily: "Plex", fontSize: 40, color: "rgba(255,255,255,0.8)" }}>
          {rest.map((m, k) => (
            <div key={m.username} style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{k + 2}. {m.name}</span><span>{m.match}%</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "Plex", fontSize: 26 * (story ? 1.4 : 1), color: "rgba(255,255,255,0.6)" }}>
        <div style={{ display: "flex", fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 40 * (story ? 1.4 : 1), color: "#fff" }}>ChessBlend</div>
        <div style={{ display: "flex" }}>Which master are you?</div>
      </div>
    </div>
  );
}

export async function renderShareImage(r: BlendRecord | MatchRecord, format: "og" | "story") {
  const size = format === "og" ? { width: 1200, height: 630 } : { width: 1080, height: 1920 };
  const node = r.kind === "blend" ? blendCard(r, format === "story") : matchCard(r, format === "story");
  return new ImageResponse(node, {
    ...size,
    fonts: await loadFonts(),
    headers: { "Cache-Control": "public, max-age=86400, immutable" },
  });
}

export function notFoundImage(format: "og" | "story") {
  const size = format === "og" ? { width: 1200, height: 630 } : { width: 1080, height: 1920 };
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: PAGE, color: MUTED, fontSize: 48 }}>ChessBlend</div>,
    size,
  );
}
